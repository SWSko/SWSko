import { describe, expect, it, vi } from "vitest";
import { ARTICLE_REGIONS, districtTitle, splitRegions } from "./article-regions";
import {
  ARTICLE_DISTRICTS,
  DEFAULT_ARTICLE_OPTIONS,
  DISTRICT_GROUPS,
  articleOptionsSchema,
  estimateCost,
  type ArticleOptions,
} from "./ai-article-options";
import {
  buildArticlePrompt,
  articleInputSchema,
  composeContent,
  dayConfidence,
  dayLabel,
  mapSlots,
  parseArticle,
  periodLabel,
  replaceSlots,
  slotCaption,
} from "./ai-article";
import {
  articleDays,
  articleOpenMeteoUrl,
  buildDistricts,
  buildRegions,
  confidence,
  flowDirection,
  meanDirection,
  openMeteoArticleRows,
  pressureCenters,
  windName,
  type ArticleInput,
  type DistrictInput,
} from "./ai-article-data";
import { EVAL_STATIONS } from "./forecast-eval";

const NOW = new Date("2026-12-27T08:00:00Z");
const DAYS = ["2026-12-28", "2026-12-29", "2026-12-30"];

const own = (days: string[], tmax: number, precip = 1) =>
  ({
    run: "2026-12-27T00:00:00Z",
    generated: "",
    districts: [
      {
        name: "Poprad",
        days: days.map((date) => ({ date, tmax, tmin: -2, precip, snow: 1, frz: 2, gust: 30 })),
      },
    ],
    stations: EVAL_STATIONS.map((s) => ({
      id: s.id,
      days: days.map((date) => ({ date, tmax, tmin: -2, precip, snow: 1.24, frz: 2, gust: 30 })),
    })),
  }) as unknown as Parameters<typeof buildRegions>[1];

const openMeteo = (tmax: number) =>
  EVAL_STATIONS.map(() => {
    const daily: Record<string, unknown[]> = { time: DAYS };
    for (const m of ["icon_seamless", "ecmwf_ifs025", "gfs_seamless"]) {
      daily[`temperature_2m_max_${m}`] = DAYS.map(() => tmax);
      daily[`temperature_2m_min_${m}`] = DAYS.map(() => -2);
      daily[`precipitation_sum_${m}`] = DAYS.map(() => 1);
      daily[`wind_gusts_10m_max_${m}`] = DAYS.map(() => 40);
      daily[`cloud_cover_mean_${m}`] = DAYS.map(() => 80);
      daily[`wind_direction_10m_dominant_${m}`] = DAYS.map(() => 270);
    }
    return { daily };
  });

const input = (): ArticleInput => ({
  days: DAYS,
  runs: { aladin: "2026-12-27T00:00:00Z", iconEu: "2026-12-27T00:00:00Z", vyska: null },
  regions: buildRegions(
    DAYS,
    own(DAYS.slice(0, 2), 3),
    own(DAYS, 9),
    openMeteoArticleRows(openMeteo(4), DAYS),
  ),
  upper: {
    slovensko: [{ cas: "x", t850: -3, t500: -25, gph500: 550, tlak: 1010, prudenie500: "západný" }],
    t850Modely: [],
    tlakoveUtvary: [],
  },
});

const reply = () => {
  const text = "Čaká nás prevažne oblačné počasie so slabými zrážkami.";
  const perDay = Object.fromEntries(DAYS.map((d) => [d, text]));
  return {
    title: "Premenlivé dni pred nami",
    perex: "Čakajú nás slabé zrážky a mierne oteplenie.",
    situation: "Od západu bude postupovať tlaková níž, ktorá prinesie zrážky na väčšinu územia.",
    days: perDay,
    regions: Object.fromEntries(ARTICLE_REGIONS.map((r) => [r.id, perDay])),
    uncertainty: "Modely sa rozchádzajú najmä v teplote, tretí deň ešte upresníme.",
  };
};

describe("podklady článku", () => {
  it("pokrýva tri dni od zajtrajška a pýta ich od Open-Meteo", () => {
    expect(articleDays(NOW)).toEqual(DAYS);
    expect(articleOpenMeteoUrl(NOW)).toContain("start_date=2026-12-28&end_date=2026-12-30");
  });

  it("každá stanica patrí práve do jednej oblasti", () => {
    const ids = ARTICLE_REGIONS.flatMap((r) => [...r.stations] as number[]);
    expect([...ids].sort()).toEqual(EVAL_STATIONS.map((s) => s.id).sort());
  });

  it("spája ALADIN, ICON-EU a Priemer SWS a meria rozdiely", () => {
    const sever = input().regions.find((r) => r.id === "sever")!;
    const [first, , third] = sever.days;
    expect(first!.aladin?.tmax).toEqual([3, 3]);
    expect(first!.iconEu?.tmax).toEqual([9, 9]);
    // (3 + 9 + 4 + 4 + 4) / 5
    expect(first!.priemerSws?.tmax).toEqual([4.8, 4.8]);
    expect(first!.rozdiel).toEqual({ teplota: 6, zrazky: 0, modely: 5 });
    expect(first!.istota).toBe("nízka");
    expect(first!.smerVetra).toBe("západný");
    expect(first!.mrznuce).toBe(2);
    expect(first!.aladin?.snow).toBe(1.2);
    expect(third!.aladin).toBeNull();
    expect(third!.iconEu).not.toBeNull();
  });

  it("istota klesá s rozdielmi a bez ALADIN-u nie je vysoká", () => {
    expect(confidence(2, 3, 8, true)).toBe("vysoká");
    expect(confidence(2, 3, 7, false)).toBe("stredná");
    expect(confidence(4, 3, 8, true)).toBe("stredná");
    expect(confidence(2, 13, 8, true)).toBe("nízka");
    expect(confidence(null, 1, 8, true)).toBe("nízka");
    expect(confidence(1, 1, 2, true)).toBe("nízka");
  });

  it("smer vetra počíta cez sever správne", () => {
    expect(windName(meanDirection([350, 10])!)).toBe("severný");
    expect(meanDirection([0, 180])).toBeNull();
  });

  it("prúdenie a tlakové útvary číta z polí", () => {
    const g = { lat0: 25, lon0: -45, d: 0.5, nx: 211, ny: 101 };
    const field = (f: (lat: number, lon: number) => number) =>
      Float32Array.from({ length: g.nx * g.ny }, (_, i) =>
        f(g.lat0 + Math.floor(i / g.nx) * g.d, g.lon0 + (i % g.nx) * g.d),
      );
    // na severe nižšie hodnoty = západné prúdenie, na východe nižšie = severné
    expect(
      windName(
        flowDirection(
          g,
          field((lat) => 600 - lat),
          48.7,
          19.5,
        )!,
      ),
    ).toBe("západný");
    expect(
      windName(
        flowDirection(
          g,
          field((_, lon) => 600 - lon),
          48.7,
          19.5,
        )!,
      ),
    ).toBe("severný");
    const msl = field((lat, lon) => 1015 - 30 * Math.exp(-((lat - 60) ** 2 + (lon - 5) ** 2) / 60));
    expect(pressureCenters(g, msl)).toEqual([{ typ: "níž", hPa: 985, lat: 60, lon: 5 }]);
  });
});

describe("text článku", () => {
  it("rozdelí sa na oblasti a vždy obsahuje vypočítanú neistotu", () => {
    const data = input();
    const content = composeContent(parseArticle(JSON.stringify(reply()), DAYS), data);
    const parts = splitRegions(content)!;
    expect(parts.regions.map((r) => r.name)).toEqual(ARTICLE_REGIONS.map((r) => r.name));
    expect(parts.regions[0]!.content).toContain("✅ PONDELOK 28. 12.:");
    expect(parts.after).toHaveLength(1);
    expect(parts.after[0]!.heading).toBe("Neistota predpovede");
    expect(parts.after[0]!.content).toContain("Pondelok 28. 12. – istota nízka.");
    expect(parts.after[0]!.content).toContain("teplota do 6 °C");
    expect(parts.after[0]!.content).toContain("ALADIN tento deň ešte celý nepokrýva");
    expect(dayConfidence(data).map((d) => d.bezAladinu)).toEqual([false, false, true]);
    expect(mapSlots(content).map((s) => [s.level, s.cover])).toEqual([
      [500, true],
      [850, false],
      [500, false],
    ]);
    expect(replaceSlots(content, () => "")).not.toContain("[výšková mapa");
  });

  it("neúplnú odpoveď AI odmietne a nadpis v texte oblasti neutralizuje", () => {
    expect(() => parseArticle("prepáč", DAYS)).toThrow("očakávanom tvare");
    expect(() => parseArticle('{"title": "x', DAYS)).toThrow();
    const bad = reply();
    delete (bad.regions as Record<string, unknown>)["sever"];
    expect(() => parseArticle(JSON.stringify(bad), DAYS)).toThrow("regions.sever");
    const tricky = reply();
    tricky.situation += "\n### Západ\nx";
    const content = composeContent(parseArticle(JSON.stringify(tricky), DAYS), input());
    expect(splitRegions(content)!.regions[0]!.content).toContain("PONDELOK");
  });

  it("bežný článok bez oblastí ostane celý", () => {
    expect(splitRegions("Prvý odsek\n\n### Západ\nlen jedna")).toBeNull();
  });

  it("zadanie má všetky oblasti a podklady prejdú kontrolou", () => {
    const { system, user } = buildArticlePrompt(input(), "orografia");
    for (const r of ARTICLE_REGIONS) expect(system).toContain(`"${r.id}"`);
    expect(user).toContain("priemerSws");
    expect(articleInputSchema.safeParse(JSON.parse(JSON.stringify(input()))).success).toBe(true);
    expect(articleInputSchema.safeParse({ days: DAYS }).success).toBe(false);
  });

  it("popis mapy má miestny čas", () => {
    const slot = { level: 850 as const, cover: false };
    expect(slotCaption({ ...slot, date: "2026-12-28" })).toContain("28. 12. o 13:00");
    expect(slotCaption({ ...slot, date: "2026-07-01" })).toContain("1. 7. o 14:00");
  });

  it("popisuje dni aj obdobie cez prelom roka", () => {
    expect(dayLabel("2026-12-28")).toBe("pondelok 28. 12.");
    expect(periodLabel(DAYS)).toBe("28. 12. – 30. 12. 2026");
    expect(periodLabel(["2026-12-30", "2027-01-01"])).toBe("30. 12. 2026 – 1. 1. 2027");
  });
});

describe("voľby článku", () => {
  const options = (patch: Partial<ArticleOptions>) =>
    articleOptionsSchema.parse({ ...DEFAULT_ARTICLE_OPTIONS, ...patch });
  const texts = (days: string[]) => Object.fromEntries(days.map((d) => [d, "Bude oblačno."]));

  it("každý okres je v ponuke raz, mestá ako jeden", () => {
    const all = DISTRICT_GROUPS.flatMap((g) => g.districts);
    expect([...all].sort()).toEqual([...ARTICLE_DISTRICTS].sort());
    expect(ARTICLE_DISTRICTS).toHaveLength(72);
    expect(DISTRICT_GROUPS.some((g) => g.name === "Iné")).toBe(false);
    expect(ARTICLE_DISTRICTS).toContain("Košice - okolie");
    expect(articleOptionsSchema.safeParse({ ...DEFAULT_ARTICLE_OPTIONS, days: 6 }).success).toBe(
      false,
    );
    expect(() => options({ districts: ["Praha"] })).toThrow();
  });

  it("bez oblastí ich nepýta ani nevkladá, pridá zameranie a pokyn", () => {
    const o = options({ regions: false, focus: ["sneh"], note: "Spomeň Silvester", maps: false });
    const { system } = buildArticlePrompt(input(), "orografia", o);
    expect(system).not.toContain('"regions"');
    expect(system).toContain("hranica sneženia a nový sneh");
    expect(system).toContain("Spomeň Silvester");
    const { regions: _, ...rest } = reply();
    const content = composeContent(parseArticle(JSON.stringify(rest), DAYS, o), input(), o);
    expect(splitRegions(content)).toBeNull();
    expect(mapSlots(content)).toEqual([]);
    expect(content).not.toContain("výškové mapy");
    expect(content).toContain("### Neistota predpovede");
  });

  it("forma predpoveď má časti dňa a jeden deň nemá mapu dvakrát", () => {
    const o = options({ style: "predpoved", days: 1, regions: false });
    const one = { ...input(), days: DAYS.slice(0, 1) };
    const day = {
      noc: "Oblačno.",
      teplotaNoc: "1 až -4°C",
      den: "Zamračené s dažďom.",
      teplotaDen: "2 až 7°C",
      vietor: "Západný do 40 km/h.",
      uhrny: "Do 5 mm.",
    };
    const raw = JSON.stringify({ ...reply(), days: { [DAYS[0]!]: day } });
    const content = composeContent(parseArticle(raw, one.days, o), one, o);
    expect(content).toContain(
      "✅ PONDELOK 28. 12.:\n\nNoc: Oblačno.\n\nTeplota: 1 až -4°C\n\nDeň:",
    );
    expect(mapSlots(content).map((s) => s.level)).toEqual([500, 850]);
    expect(periodLabel(one.days)).toBe("28. 12. 2026");
  });

  it("okresy majú vlastné hodnoty a v článku vlastnú časť", () => {
    const districts = buildDistricts(["Poprad"], DAYS, own(DAYS.slice(0, 2), 3), own(DAYS, 9));
    expect(districts[0]!.days[0]!.tmax).toEqual([3, 9]);
    expect(districts[0]!.days[2]!.tmax).toEqual([null, 9]);
    const article = parseArticle(JSON.stringify(reply()), DAYS);
    const content = composeContent(article, input(), DEFAULT_ARTICLE_OPTIONS, {
      Poprad: texts(DAYS),
      Bratislava: texts(DAYS),
    });
    const parts = splitRegions(content)!;
    expect(parts.regions).toHaveLength(5);
    expect(parts.districts.map((d) => d.id)).toEqual(["okres-poprad", "okres-bratislava"]);
    expect(parts.after.map((s) => s.heading)).toEqual(["Neistota predpovede"]);
    expect(districtTitle("Bratislava")).toBe("Bratislava");
    expect(districtTitle("Poprad")).toBe("Okres Poprad");
  });

  it("okresy píše po skupinách a chýbajúce skúsi znova", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { writeDistricts } = await import("./ai-article.server");
    const names = ARTICLE_DISTRICTS.slice(0, 30);
    const data = { ...input(), districts: buildDistricts(names, DAYS, null, own(DAYS, 9)) };
    const article = parseArticle(JSON.stringify(reply()), DAYS);
    const failed = new Set<string>();
    const write = vi.fn(async (_: string, user: string) => {
      const list = (JSON.parse(user.slice(user.lastIndexOf("\n") + 1)) as DistrictInput[]).map(
        (d) => d.name,
      );
      if (list.includes("Bardejov") && !failed.has("x")) {
        failed.add("x");
        throw new Error("výpadok");
      }
      // Brezno AI nikdy nedodá
      return JSON.stringify(
        Object.fromEntries(list.filter((n) => n !== "Brezno").map((n) => [n, texts(DAYS)])),
      );
    });
    const out = await writeDistricts(write, article, data, options({ districts: names }));
    expect(out.missing).toEqual(["Brezno"]);
    expect(Object.keys(out.texts)).toHaveLength(29);
    expect(write).toHaveBeenCalledTimes(4);
  });

  it("odhad ceny rastie s rozsahom", () => {
    const base = estimateCost(options({}));
    expect(base).toBeGreaterThan(0.2);
    expect(base).toBeLessThan(0.6);
    expect(estimateCost(options({ districts: ARTICLE_DISTRICTS }))).toBeGreaterThan(base * 2);
  });
});

describe("dlhá odpoveď", () => {
  it("posiela medzery a na konci platný JSON aj pri chybe", async () => {
    const { keepAliveJson } = await import("./ai-article.server");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const slow = keepAliveJson(async () => {
      await new Promise((r) => setTimeout(r, 40));
      return { ok: true };
    }, 10);
    const text = await slow.text();
    expect(text.length).toBeGreaterThan(12);
    expect(JSON.parse(text)).toEqual({ ok: true });
    const failed = keepAliveJson(async () => {
      throw new Error("Došli AI kredity.");
    });
    expect(await failed.json()).toEqual({ ok: false, error: "Došli AI kredity." });
  });
});
