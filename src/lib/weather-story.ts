import type { FeatureCollection } from "geojson";
import { z } from "zod";
import { DISTRICT_CENTERS } from "@/lib/district-centers";
import { colorAt, HEAT_SCALES } from "@/lib/heat";
import { polygonsOf } from "@/lib/report-image";
import { isExcludedFromNightMin, isMountainStation, SHMU_STATION_MAP } from "@/lib/shmu-stations";

/** Príbeh počasia: priebeh jednej udalosti, ktorý vznikne na pokyn v administrácii. */
export const STORY_KINDS = ["wind", "storm", "rain", "temp"] as const;
export type StoryKind = (typeof STORY_KINDS)[number];
export const STORY_LABEL: Record<StoryKind, string> = {
  wind: "Vietor",
  storm: "Búrky",
  rain: "Zrážky",
  temp: "Teploty",
};

const MIN = 60_000;
export const STORY_SLOT = 10 * MIN;
export const STORY_MAX_HOURS = 48;
/** SHMÚ drží minútové merania aj radar približne mesiac. */
export const STORY_MAX_AGE_DAYS = 30;
/** Blesky máme vo vlastnej databáze len 48 hodín. */
export const STRIKE_HOURS = 48;
const MAX_FRAMES = 73;
const MAX_POINTS = 400;

/** Jedna desaťminútovka jednej stanice; časy sú v ms, `at` je koniec desaťminútovky. */
export type StorySlot = {
  id: string;
  at: number;
  gust: [number, number] | null;
  min: [number, number] | null;
  max: [number, number] | null;
  temp: number | null;
  rain: number | null;
};
export type StoryStrike = { at: number; lat: number; lon: number; okres: string };
/** Merania jednej hodiny; `complete` = false, keď sa niektorý súbor SHMÚ nenačítal. */
export type StoryHour = {
  slots: StorySlot[];
  strikes: StoryStrike[];
  complete: boolean;
  reason?: string;
};

const num = z.number().finite();
const count = z.number().int().nonnegative();
export const storyDataSchema = z.object({
  v: z.literal(1),
  kind: z.enum(STORY_KINDS),
  from: z.string().datetime(),
  to: z.string().datetime(),
  /** koniec každej snímky */
  times: z.array(z.string().datetime()).min(2).max(MAX_FRAMES),
  stations: z
    .array(
      z.object({
        id: z.string().max(20),
        name: z.string().max(60),
        lat: num,
        lon: num,
        okres: z.string().max(40),
        mountain: z.boolean(),
        values: z.array(num.nullable()).max(MAX_FRAMES),
      }),
    )
    .max(200),
  /** stĺpce pod mapou */
  series: z.array(num).max(MAX_FRAMES),
  moments: z
    .array(
      z.object({ at: z.string().datetime(), title: z.string().max(80), text: z.string().max(200) }),
    )
    .max(12),
  nums: z
    .array(
      z.object({ value: z.string().max(12), unit: z.string().max(14), label: z.string().max(90) }),
    )
    .max(4),
  strikes: z
    .array(z.array(z.tuple([num, num])).max(MAX_POINTS))
    .max(MAX_FRAMES)
    .optional(),
  /** okres → [snímka, počet bleskov] */
  okresStrikes: z
    .record(z.string().max(40), z.array(z.tuple([count, count])).max(MAX_FRAMES))
    .optional(),
  /** radar po snímkach; prázdny text = snímka chýba */
  radar: z
    .array(
      z
        .string()
        .regex(/^([A-N]\d{0,5})*$/)
        .max(40_000),
    )
    .max(MAX_FRAMES)
    .optional(),
});
export type StoryData = z.infer<typeof storyDataSchema>;
export type StoryMoment = StoryData["moments"][number];

/* ---------- čas ---------- */

const TZ = "Europe/Bratislava";
const clockFmt = new Intl.DateTimeFormat("sk-SK", {
  timeZone: TZ,
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});
const dayFmt = new Intl.DateTimeFormat("sk-SK", { timeZone: TZ, day: "numeric", month: "numeric" });
const longFmt = new Intl.DateTimeFormat("sk-SK", {
  timeZone: TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const isoDayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const storyClock = (iso: string | number) => clockFmt.format(new Date(iso));
const storyDay = (iso: string | number) => isoDayFmt.format(new Date(iso));

/** Ak príbeh prechádza cez polnoc, čas dostane aj dátum. */
export function storyTime(data: Pick<StoryData, "from" | "to">, iso: string): string {
  const oneDay = storyDay(data.from) === storyDay(Date.parse(data.to) - 1);
  return oneDay ? storyClock(iso) : `${dayFmt.format(new Date(iso))} ${storyClock(iso)}`;
}
/** „piatok 1. januára 2027, 15:00 – 21:30“ */
export function storyPeriod({ from, to }: Pick<StoryData, "from" | "to">): string {
  if (storyDay(from) === storyDay(Date.parse(to) - 1))
    return `${longFmt.format(new Date(from))}, ${storyClock(from)} – ${storyClock(to)}`;
  const part = (iso: string) => `${dayFmt.format(new Date(iso))} ${storyClock(iso)}`;
  return `${part(from)} – ${part(to)} ${storyDay(to).slice(0, 4)}`;
}

/** Dôvod, prečo sa z obdobia príbeh nedá spraviť; null = v poriadku. */
export function storyRangeError(
  kind: StoryKind,
  range: { from: string; to: string },
  now = Date.now(),
): string | null {
  const from = Date.parse(range.from);
  const to = Date.parse(range.to);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return "Zadaj platný dátum a čas.";
  if (from % STORY_SLOT || to % STORY_SLOT) return "Vyber čas po desiatich minútach.";
  if (to > now) return "Koniec nemôže byť v budúcnosti.";
  if (to - from < 2 * 3_600_000) return "Obdobie musí mať aspoň 2 hodiny.";
  if (to - from > STORY_MAX_HOURS * 3_600_000) return "Obdobie môže mať najviac 48 hodín.";
  if (kind === "storm" && from < now - STRIKE_HOURS * 3_600_000)
    return "Blesky máme uložené len 48 hodín dozadu. Vyber neskorší začiatok.";
  if (from < now - STORY_MAX_AGE_DAYS * 86_400_000)
    return "Podrobné merania sú dostupné najviac 30 dní dozadu.";
  return null;
}

/** Konce snímok: krok je čo najkratší tak, aby ich nebolo priveľa. */
export function storyFrames(from: number, to: number): number[] {
  const step =
    [10, 20, 30, 40, 60].map((m) => m * MIN).find((s) => Math.ceil((to - from) / s) <= 72) ??
    60 * MIN;
  const out: number[] = [];
  for (let t = from + step; t < to; t += step) out.push(t);
  out.push(to);
  return out;
}

/* ---------- výpočet ---------- */

/** Funkcia, ktorá k bodu nájde okres. */
export function okresFinder(geo: FeatureCollection): (lat: number, lon: number) => string {
  const shapes = geo.features.map((f) => ({
    name: String(f.properties?.["name"] ?? ""),
    rings: polygonsOf(f),
  }));
  return (lat, lon) =>
    shapes.find((s) =>
      s.rings.some((ring) => {
        let inside = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [ax, ay] = ring[i] as [number, number];
          const [bx, by] = ring[j] as [number, number];
          if (ay > lat !== by > lat && lon < ((bx - ax) * (lat - ay)) / (by - ay) + ax)
            inside = !inside;
        }
        return inside;
      }),
    )?.name ?? "";
}

const plural = (n: number, one: string, few: string, many: string) =>
  n === 1 ? one : n >= 2 && n <= 4 ? few : many;
const okresov = (n: number) => plural(n, "okres", "okresy", "okresov");
const bleskov = (n: number) => plural(n, "blesk", "blesky", "bleskov");
const dec = (v: number) => v.toFixed(1).replace(".", ",").replace("-0,0", "0,0").replace("-", "−");
const mm = (v: number) => (v >= 10 ? String(Math.round(v)) : dec(v));
const kmh = (ms: number) => Math.round(ms * 3.6);
const int = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0");

export const WIND_STRONG = 54;
type Station = StoryData["stations"][number];
type Event = { at: number; title: string; text: string };
type Reading = { s: Station; v: number; at: number };
const top = (list: Reading[]) =>
  list.reduce<Reading | null>((a, b) => (!a || b.v > a.v ? b : a), null);

type Build = {
  kind: StoryKind;
  from: string;
  to: string;
  slots: StorySlot[];
  strikes?: StoryStrike[];
  okresOf: (lat: number, lon: number) => string;
};

/** Z meraní poskladá celý príbeh; texty sú len návrh, v administrácii sa dajú prepísať. */
export function buildStory(input: Build): { title: string; lead: string; data: StoryData } {
  const { kind } = input;
  const from = Date.parse(input.from);
  const to = Date.parse(input.to);
  const ends = storyFrames(from, to);
  const frameOf = (at: number) => ends.findIndex((e) => at <= e);

  const stations = new Map<string, Station>();
  const rows: { s: Station; slot: StorySlot }[] = [];
  const ordered = input.slots
    .filter((slot) => slot.at > from && slot.at <= to)
    .sort((a, b) => a.at - b.at);
  for (const slot of ordered) {
    const meta = SHMU_STATION_MAP[Number(slot.id.replace("shmu-", ""))];
    if (!meta) continue;
    let s = stations.get(slot.id);
    if (!s) {
      s = {
        id: slot.id,
        name: meta.name,
        lat: meta.lat,
        lon: meta.lon,
        okres: input.okresOf(meta.lat, meta.lon),
        mountain: isMountainStation(meta.name),
        values: ends.map(() => null),
      };
      stations.set(slot.id, s);
    }
    rows.push({ s, slot });
    const i = frameOf(slot.at);
    const prev = s.values[i] ?? null;
    if (kind === "wind" && slot.gust) s.values[i] = Math.max(prev ?? 0, kmh(slot.gust[0]));
    if (kind === "rain" && slot.rain != null)
      s.values[i] = Math.round(((prev ?? 0) + slot.rain) * 10) / 10;
    if (kind === "temp" && slot.temp != null) s.values[i] = slot.temp;
  }
  const gusts = rows.flatMap(({ s, slot }) =>
    slot.gust ? [{ s, v: kmh(slot.gust[0]), at: slot.gust[1] }] : [],
  );
  const rains = rows.flatMap(({ s, slot }) =>
    slot.rain != null ? [{ s, v: slot.rain, at: slot.at }] : [],
  );
  const ctx: Context = {
    from,
    to,
    ends,
    frameOf,
    rows,
    gusts,
    rains,
    strikes: [],
    stations: [...stations.values()],
  };
  if (kind === "storm")
    ctx.strikes = (input.strikes ?? [])
      .filter((s) => s.at > from && s.at <= to)
      .sort((a, b) => a.at - b.at);
  if (kind === "storm" ? !ctx.strikes.length : !stations.size)
    throw new Error(
      kind === "storm"
        ? "V tomto období sme na Slovensku nezachytili žiadny blesk."
        : "Pre toto obdobie nemáme merania. Vyber iné.",
    );
  const made = { wind, storm, rain, temp }[kind](ctx);
  const iso = (ms: number) => new Date(ms).toISOString();
  return {
    title: storyTitle(kind, from, to, ctx),
    lead: made.lead,
    data: {
      v: 1,
      kind,
      from: iso(from),
      to: iso(to),
      times: ends.map(iso),
      stations: kind === "storm" ? [] : ctx.stations.filter((s) => s.values.some((v) => v != null)),
      series: made.series,
      moments: made.events
        .sort((a, b) => a.at - b.at)
        .slice(0, 12)
        .map(({ at, title, text }) => ({ at: iso(at), title, text })),
      nums: made.nums,
      ...(kind === "storm" ? strikeData(ctx) : {}),
    },
  };
}

type Context = {
  from: number;
  to: number;
  ends: number[];
  frameOf: (at: number) => number;
  rows: { s: Station; slot: StorySlot }[];
  gusts: Reading[];
  rains: Reading[];
  strikes: StoryStrike[];
  stations: Station[];
};
type Made = {
  lead: string;
  series: number[];
  events: Event[];
  nums: StoryData["nums"];
};

function storyTitle(kind: StoryKind, from: number, to: number, ctx: Context): string {
  const hour = Number(storyClock((from + to) / 2).split(":")[0]);
  const part =
    to - from > 26 * 3_600_000
      ? 4
      : to - from > 14 * 3_600_000
        ? 1
        : hour < 5
          ? 3
          : hour < 10
            ? 0
            : hour < 17
              ? 1
              : hour < 22
                ? 2
                : 3;
  const words: Record<StoryKind, string[]> = {
    wind: ["Vetristé ráno", "Vetristý deň", "Vetristý večer", "Vetristá noc", "Vetristé dni"],
    storm: ["Búrkové ráno", "Búrkový deň", "Búrkový večer", "Búrková noc", "Búrkové dni"],
    rain: [
      "Ráno so zrážkami",
      "Deň so zrážkami",
      "Večer so zrážkami",
      "Noc so zrážkami",
      "Dni so zrážkami",
    ],
    temp: [
      "Teploty ráno",
      "Teploty cez deň",
      "Teploty večer",
      "Teploty v noci",
      "Ako sa menili teploty",
    ],
  };
  if (kind === "temp") {
    const all = lowTemps(ctx);
    if (Math.max(...all.map((r) => r.v)) >= 30)
      return ["Horúce ráno", "Horúci deň", "Horúci večer", "Horúca noc", "Horúce dni"][part]!;
    if (Math.min(...all.map((r) => r.v)) <= -5)
      return ["Mrazivé ráno", "Mrazivý deň", "Mrazivý večer", "Mrazivá noc", "Mrazivé dni"][part]!;
  }
  return words[kind][part]!;
}

function wind({ gusts, ends, frameOf, to }: Context): Made {
  const byTime = [...gusts].sort((a, b) => a.at - b.at);
  const low = byTime.filter((g) => !g.s.mountain);
  const high = byTime.filter((g) => g.s.mountain);
  const strong = low.filter((g) => g.v >= WIND_STRONG);
  const events: Event[] = [];
  const say = (g: Reading) => `${g.s.name} ${g.v} km/h.`;
  const maxLow = top(low);
  const maxHigh = top(high);
  const firstLow = strong[0];
  const firstHigh = high.find((g) => g.v >= 72);
  if (firstHigh && firstHigh !== maxHigh && (!firstLow || firstHigh.at < firstLow.at))
    events.push({ at: firstHigh.at, title: "Prvé sa ozvali hory", text: say(firstHigh) });
  if (firstLow && firstLow !== maxLow)
    events.push({ at: firstLow.at, title: "Silný vietor aj mimo hôr", text: say(firstLow) });
  const reached = new Set<string>();
  const marks = [5, 15, 30, 50];
  for (const g of strong) {
    reached.add(g.s.okres);
    if (reached.size !== marks[0]) continue;
    const names = [...reached].slice(-3).join(", ");
    events.push({
      at: g.at,
      title: `Silný vietor už v ${marks.shift()} okresoch`,
      text: `Pribudli: ${names}.`,
    });
  }
  if (maxLow)
    events.push({ at: maxLow.at, title: "Najsilnejší náraz mimo hôr", text: say(maxLow) });
  if (maxHigh && maxHigh.v >= WIND_STRONG)
    events.push({ at: maxHigh.at, title: "Najsilnejší náraz na horách", text: say(maxHigh) });
  const last = strong.at(-1);
  if (last && last !== maxLow && to - last.at >= 60 * MIN)
    events.push({
      at: last.at,
      title: "Vietor mimo hôr zoslabol",
      text: `Posledný silný náraz: ${say(last)}`,
    });
  const series = ends.map(() => 0);
  for (const g of low) {
    const i = frameOf(g.at);
    if (i >= 0) series[i] = Math.max(series[i]!, g.v);
  }
  const strongHours = new Set(strong.map((g) => Math.floor(g.at / 3_600_000))).size;
  return {
    series,
    events,
    lead: maxLow
      ? `Najsilnejší náraz mimo hôr dosiahol ${maxLow.v} km/h (${maxLow.s.name}).` +
        (reached.size ? ` Silný vietor zasiahol ${reached.size} ${okresov(reached.size)}.` : "") +
        " Pozri si, ako postupoval."
      : "Pozri si, ako vietor postupoval.",
    nums: [
      ...(maxLow
        ? [
            {
              value: String(maxLow.v),
              unit: "km/h",
              label: `najsilnejší náraz mimo hôr, ${maxLow.s.name}`,
            },
          ]
        : []),
      ...(maxHigh
        ? [
            {
              value: String(maxHigh.v),
              unit: "km/h",
              label: `najsilnejší náraz na horách, ${maxHigh.s.name}`,
            },
          ]
        : []),
      {
        value: String(reached.size),
        unit: okresov(reached.size),
        label: "kde stanice mimo hôr namerali silný vietor",
      },
      {
        value: String(strongHours),
        unit: plural(strongHours, "hodina", "hodiny", "hodín"),
        label: "s aspoň jedným silným nárazom",
      },
    ],
  };
}

function rain({ rains, ends, frameOf, stations, to }: Context): Made {
  const events: Event[] = [];
  const sums = new Map<string, number>();
  const marks = [10, 20, 40, 60, 100];
  const first = rains.find((r) => r.v >= 0.2);
  if (first)
    events.push({
      at: first.at,
      title: "Prvé zrážky",
      text: `Ako prvá ich zachytila stanica ${first.s.name}.`,
    });
  const crossed: Event[] = [];
  for (const r of rains) {
    const sum = (sums.get(r.s.id) ?? 0) + r.v;
    sums.set(r.s.id, sum);
    if (marks.length && sum >= marks[0]!) {
      const mark = marks.filter((m) => sum >= m).at(-1)!;
      marks.splice(0, marks.indexOf(mark) + 1);
      crossed.push({
        at: r.at,
        title: `Padlo už ${mark} mm`,
        text: `Prvá bola stanica ${r.s.name}.`,
      });
    }
  }
  events.push(...crossed.slice(-3));
  const peak = top(rains);
  if (peak && peak.v >= 2)
    events.push({
      at: peak.at,
      title: "Najsilnejšie zrážky",
      text: `${peak.s.name} ${mm(peak.v)} mm za 10 minút.`,
    });
  const total = top(stations.map((s) => ({ s, v: sums.get(s.id) ?? 0, at: to })));
  if (total && total.v > 0)
    events.push({
      at: to,
      title: "Najviac za celé obdobie",
      text: `${total.s.name} ${mm(total.v)} mm.`,
    });
  const all = [...sums.values()];
  const mean = all.reduce((a, b) => a + b, 0) / (all.length || 1);
  // pri slabých zrážkach by „0 staníc s úhrnom aspoň 10 mm“ nič nepovedalo
  const mark = total && total.v >= 10 ? 10 : 0.1;
  const wet = all.filter((v) => v >= mark).length;
  const perFrame = ends.map(() => 0);
  for (const r of rains) perFrame[frameOf(r.at)]! += r.v / (all.length || 1);
  return {
    series: perFrame.map((v) => Math.round(v * 100) / 100),
    events,
    lead: total?.v
      ? `Najviac zrážok namerala stanica ${total.s.name}, ${mm(total.v)} mm.${mean >= 0.1 ? ` Priemer všetkých staníc je ${mm(mean)} mm.` : " Inde takmer nepršalo."}`
      : "V tomto období stanice nenamerali žiadne zrážky.",
    nums: [
      ...(total
        ? [{ value: mm(total.v), unit: "mm", label: `najvyšší úhrn, ${total.s.name}` }]
        : []),
      ...(peak
        ? [{ value: mm(peak.v), unit: "mm", label: `najviac za 10 minút, ${peak.s.name}` }]
        : []),
      { value: mm(mean), unit: "mm", label: "priemer všetkých staníc" },
      {
        value: String(wet),
        unit: plural(wet, "stanica", "stanice", "staníc"),
        label: mark === 10 ? "s úhrnom aspoň 10 mm" : "namerali zrážky",
      },
    ],
  };
}

function storm({ strikes, gusts, rains, ends, frameOf, to }: Context): Made {
  const events: Event[] = [];
  const first = strikes[0]!;
  const last = strikes.at(-1)!;
  events.push({ at: first.at, title: "Prvý blesk", text: `Okres ${first.okres}.` });
  const byOkres = new Map<string, number>();
  const slots = new Map<number, StoryStrike[]>();
  for (const s of strikes) {
    byOkres.set(s.okres, (byOkres.get(s.okres) ?? 0) + 1);
    const at = Math.ceil(s.at / STORY_SLOT) * STORY_SLOT;
    slots.set(at, [...(slots.get(at) ?? []), s]);
  }
  const most = (list: StoryStrike[]) => {
    const n = new Map<string, number>();
    for (const s of list) n.set(s.okres, (n.get(s.okres) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1])[0]!;
  };
  const [peakAt, peak] = [...slots].sort((a, b) => b[1].length - a[1].length)[0]!;
  if (strikes.length >= 10)
    events.push({
      at: Math.min(peakAt, to),
      title: "Vrchol búrok",
      text: `${int(peak.length)} ${bleskov(peak.length)} za 10 minút, najviac okres ${most(peak)[0]}.`,
    });
  const gust = top(gusts.filter((g) => !g.s.mountain));
  if (gust && gust.v >= WIND_STRONG)
    events.push({
      at: gust.at,
      title: "Najsilnejší náraz vetra",
      text: `${gust.s.name} ${gust.v} km/h.`,
    });
  const wet = top(rains);
  if (wet && wet.v >= 3)
    events.push({
      at: wet.at,
      title: "Najsilnejší dážď",
      text: `${wet.s.name} ${mm(wet.v)} mm za 10 minút.`,
    });
  if (strikes.length > 1 && to - last.at >= 30 * MIN)
    events.push({ at: last.at, title: "Posledný blesk", text: `Okres ${last.okres}.` });
  const series = ends.map(() => 0);
  for (const s of strikes) series[frameOf(s.at)]! += 1;
  const [topOkres, topCount] = [...byOkres].sort((a, b) => b[1] - a[1])[0]!;
  return {
    series,
    events,
    lead: `Zachytili sme ${int(strikes.length)} ${bleskov(strikes.length)}, najviac v okrese ${topOkres}. Pozri si, kadiaľ búrky prešli.`,
    nums: [
      { value: int(strikes.length), unit: bleskov(strikes.length), label: "na Slovensku spolu" },
      { value: String(byOkres.size), unit: okresov(byOkres.size), label: "zasiahli blesky" },
      { value: int(topCount), unit: bleskov(topCount), label: `najviac, okres ${topOkres}` },
      ...(gust
        ? [
            {
              value: String(gust.v),
              unit: "km/h",
              label: `najsilnejší náraz vetra, ${gust.s.name}`,
            },
          ]
        : []),
    ],
  };
}

function strikeData({
  strikes,
  ends,
  frameOf,
}: Context): Pick<StoryData, "strikes" | "okresStrikes"> {
  const frames = ends.map((): [number, number][] => []);
  const counts: Record<string, Map<number, number>> = {};
  for (const s of strikes) {
    const i = frameOf(s.at);
    frames[i]!.push([Math.round(s.lat * 100) / 100, Math.round(s.lon * 100) / 100]);
    const c = (counts[s.okres] ??= new Map());
    c.set(i, (c.get(i) ?? 0) + 1);
  }
  return {
    // pri silnej búrke stačí rovnomerná vzorka bodov, počty ostávajú presné
    strikes: frames.map((list) =>
      list.length <= MAX_POINTS
        ? list
        : Array.from(
            { length: MAX_POINTS },
            (_, k) => list[Math.floor((k * list.length) / MAX_POINTS)]!,
          ),
    ),
    okresStrikes: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, [...v]])),
  };
}

const lowTemps = ({ rows }: Pick<Context, "rows">): Reading[] =>
  rows.flatMap(({ s, slot }) =>
    s.mountain
      ? []
      : [
          ...(slot.max ? [{ s, v: slot.max[0], at: slot.max[1] }] : []),
          // niektorá stanica má v noci nesprávne minimá
          ...(slot.min && !isExcludedFromNightMin(s.id, s.name)
            ? [{ s, v: slot.min[0], at: slot.min[1] }]
            : []),
        ],
  );

function temp(ctx: Context): Made {
  const { stations, ends } = ctx;
  const all = lowTemps(ctx).sort((a, b) => a.at - b.at);
  if (!all.length) throw new Error("Pre toto obdobie nemáme teploty. Vyber iné.");
  const max = top(all)!;
  const min = all.reduce((a, b) => (b.v < a.v ? b : a));
  const events: Event[] = [
    { at: max.at, title: "Najteplejšie", text: `${max.s.name} ${dec(max.v)} °C.` },
    { at: min.at, title: "Najchladnejšie", text: `${min.s.name} ${dec(min.v)} °C.` },
  ];
  const start = all.filter((r) => r.at <= ctx.from + 30 * MIN);
  const frost = all.find((r) => r.v < 0);
  if (frost && frost !== min && start.every((r) => r.v >= 0))
    events.push({
      at: frost.at,
      title: "Teplota klesla pod nulu",
      text: `Prvá bola stanica ${frost.s.name}.`,
    });
  const hot = all.find((r) => r.v >= 30);
  if (hot && hot !== max && start.every((r) => r.v < 30))
    events.push({ at: hot.at, title: "Prvá tridsiatka", text: `${hot.s.name} ${dec(hot.v)} °C.` });
  const low = stations.filter((s) => !s.mountain);
  // najrýchlejšia zmena za tri hodiny
  const span = Math.max(1, Math.round((180 * MIN) / (ends[1]! - ends[0]!)));
  let jump: { s: Station; a: number; b: number; i: number } | null = null;
  for (const s of low)
    for (let i = span; i < ends.length; i++) {
      const a = s.values[i - span];
      const b = s.values[i];
      if (a == null || b == null) continue;
      if (!jump || Math.abs(b - a) > Math.abs(jump.b - jump.a)) jump = { s, a, b, i };
    }
  if (jump && Math.abs(jump.b - jump.a) >= 6)
    events.push({
      at: ends[jump.i]!,
      title: jump.b < jump.a ? "Najrýchlejšie ochladenie" : "Najrýchlejšie oteplenie",
      text: `${jump.s.name} z ${dec(jump.a)} na ${dec(jump.b)} °C za 3 hodiny.`,
    });
  const series = ends.map((_, i) => {
    const v = low.flatMap((s) => (s.values[i] == null ? [] : [s.values[i]!]));
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : NaN;
  });
  // výpadok snímky nesmie v grafe vyzerať ako nula
  series.forEach((v, i) => {
    if (Number.isNaN(v)) series[i] = series[i - 1] ?? series.find((x) => !Number.isNaN(x)) ?? 0;
  });
  const change = Math.round((series.at(-1)! - series[0]!) * 10) / 10;
  return {
    series,
    events,
    lead: `Najteplejšie bolo na stanici ${max.s.name}, ${dec(max.v)} °C, najchladnejšie na stanici ${min.s.name}, ${dec(min.v)} °C. Vrcholy hôr nerátame.`,
    nums: [
      { value: dec(max.v), unit: "°C", label: `najvyššia teplota, ${max.s.name}` },
      { value: dec(min.v), unit: "°C", label: `najnižšia teplota, ${min.s.name}` },
      {
        value: dec(series.reduce((a, b) => a + b, 0) / series.length),
        unit: "°C",
        label: "priemer staníc mimo hôr",
      },
      {
        value: `${change > 0 ? "+" : ""}${dec(change)}`,
        unit: "°C",
        label: "zmena od začiatku po koniec",
      },
    ],
  };
}

/* ---------- čo je na mape v danej snímke ---------- */

const WIND_COLORS: [number, string][] = [
  [110, "#c94be0"],
  [90, "#ea4335"],
  [72, "#f58a2c"],
  [WIND_STRONG, "#f2c230"],
  [40, "#6fae7a"],
];
const RAIN_COLORS: [number, string][] = [
  [50, "#d946ef"],
  [30, "#7c5cf5"],
  [15, "#3b82f6"],
  [5, "#22b8e6"],
  [1, "#79d3ea"],
];
const STRIKE_COLORS: [number, string][] = [
  [300, "#ea4335"],
  [100, "#f58a2c"],
  [20, "#f2c230"],
  [1, "#f7e28b"],
];
const QUIET = "#5d7699";
const pick = (scale: [number, string][], v: number) => scale.find(([from]) => v >= from)?.[1];
const hex = (c: number[]) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

export function storyLegend(kind: StoryKind): { color: string; label: string }[] {
  if (kind === "temp")
    return [-10, 0, 10, 20, 30].map((v) => ({
      color: hex(colorAt(HEAT_SCALES.temp, v)),
      label: `${String(v).replace("-", "−")} °C`,
    }));
  const [scale, unit] =
    kind === "wind"
      ? [WIND_COLORS, "km/h"]
      : kind === "rain"
        ? [RAIN_COLORS, "mm"]
        : [STRIKE_COLORS, "bleskov"];
  return [...scale].reverse().map(([from, color]) => ({
    color,
    label: kind === "storm" && from === 1 ? "od 1 blesku" : `od ${from} ${unit}`,
  }));
}
export const STORY_BARS: Record<StoryKind, string> = {
  wind: "najsilnejší náraz mimo hôr",
  storm: "počet bleskov na Slovensku",
  rain: "zrážky v priemere staníc",
  temp: "priemerná teplota staníc mimo hôr",
};
export function barColor(kind: StoryKind, v: number): string {
  if (kind === "temp") return hex(colorAt(HEAT_SCALES.temp, v));
  if (kind === "wind") return pick(WIND_COLORS, v) ?? QUIET;
  return kind === "rain" ? "#3b9ff0" : "#f2c230";
}
/** Hodnota stĺpca aj s jednotkou. */
export function seriesText(kind: StoryKind, v: number): string {
  if (kind === "wind") return `${v} km/h`;
  if (kind === "temp") return `${dec(v)} °C`;
  return kind === "rain" ? `${v.toFixed(2).replace(".", ",")} mm` : `${int(v)} ${bleskov(v)}`;
}
/** Celé hodiny na osi; poloha v percentách, popis má len každá niekoľká, aby sa neprekrývali. */
export function axisHours(data: Pick<StoryData, "from" | "to">, width: number) {
  const from = Date.parse(data.from);
  const span = Date.parse(data.to) - from;
  const most = Math.max(3, Math.floor(width / 46));
  const step = [1, 2, 3, 4, 6, 8, 12].find((h) => span / 3_600_000 / h <= most) ?? 12;
  const out: { t: number; at: number; label: string }[] = [];
  for (let t = Math.ceil(from / 3_600_000) * 3_600_000; t <= from + span; t += 3_600_000) {
    const hour = Number(storyClock(t).split(":")[0]);
    const at = ((t - from) / span) * 100;
    out.push({ t, at, label: hour % step === 0 && at > 2 && at < 98 ? `${hour}:00` : "" });
  }
  return out;
}
/** Snímka najbližšej celej hodiny pred alebo po aktuálnej; `null` = celé obdobie. */
export function stepHour(
  data: Pick<StoryData, "from" | "times">,
  frame: number | null,
  dir: 1 | -1,
): number {
  const HOUR = 60 * MIN;
  const times = data.times.map((t) => Date.parse(t));
  const last = times.length - 1;
  const now = frame == null ? (dir > 0 ? Date.parse(data.from) : times[last]!) : times[frame]!;
  const target = dir > 0 ? Math.floor(now / HOUR + 1) * HOUR : Math.ceil(now / HOUR - 1) * HOUR;
  const i = times.findIndex((t) => t >= target);
  return i < 0 ? last : i;
}
/** Výšky stĺpcov 0 – 1. Teploty majú spodok pri najnižšej hodnote, ostatné pri nule. */
export function barHeights(data: Pick<StoryData, "kind" | "series">): number[] {
  const max = Math.max(...data.series);
  const min = data.kind === "temp" ? Math.min(...data.series) - 1 : 0;
  return data.series.map((v) => (max > min ? Math.max(0.03, (v - min) / (max - min)) : 0.03));
}

export type StoryDot = {
  id: string;
  lat: number;
  lon: number;
  value: number;
  text: string;
  color: string;
  /** výrazná stanica: väčší bod a číslo */
  strong: boolean;
};
export type StoryView = {
  /** okres → farba výplne */
  fills: Record<string, string>;
  /** zoradené podľa dôležitosti popisu */
  dots: StoryDot[];
  strikes: [number, number][];
  radar: string;
  note: string;
};

/** Obsah mapy v snímke `frame`; `null` = zhrnutie celého obdobia. */
export function storyView(data: StoryData, frame: number | null): StoryView {
  const i = frame ?? data.times.length - 1;
  const view: StoryView = {
    fills: {},
    dots: [],
    strikes: [],
    radar: frame == null ? "" : (data.radar?.[i] ?? ""),
    note: "",
  };
  const dot = (s: Station, value: number, text: string, color: string, strong: boolean) =>
    view.dots.push({ id: s.id, lat: s.lat, lon: s.lon, value, text, color, strong });

  if (data.kind === "storm") {
    let districts = 0;
    let total = 0;
    for (const [okres, list] of Object.entries(data.okresStrikes ?? {})) {
      const n = list.reduce((a, [f, c]) => (f <= i ? a + c : a), 0);
      const color = pick(STRIKE_COLORS, n);
      if (!color) continue;
      view.fills[okres] = color;
      districts++;
      total += n;
    }
    view.strikes = frame == null ? [] : (data.strikes?.[i] ?? []);
    view.note = total
      ? `${int(total)} ${bleskov(total)}, ${districts} ${okresov(districts)}`
      : "zatiaľ bez bleskov";
    return view;
  }
  if (data.kind === "wind") {
    const reach: Record<string, number> = {};
    const low: Point[] = [];
    for (const s of data.stations) {
      const seen = s.values.slice(0, i + 1).flatMap((v) => (v == null ? [] : [v]));
      const most = Math.max(0, ...seen);
      if (!s.mountain && seen.length) {
        reach[s.okres] = Math.max(reach[s.okres] ?? 0, most);
        low.push({ lat: s.lat, lon: s.lon, value: most });
      }
      const v = frame == null ? (seen.length ? most : null) : s.values[i];
      if (v != null) dot(s, v, String(v), pick(WIND_COLORS, v) ?? QUIET, v >= WIND_STRONG);
    }
    // okres bez vlastnej stanice dostane odhad z okolia, inak by medzi susedmi ostal prázdny
    fillDistricts(view, low, (v) => pick(WIND_COLORS, v));
    for (const [okres, v] of Object.entries(reach)) {
      const color = pick(WIND_COLORS, v);
      if (color) view.fills[okres] = color;
      else delete view.fills[okres];
    }
    const n = Object.values(reach).filter((v) => v >= WIND_STRONG).length;
    view.note = n
      ? `silný vietor nameraný v ${n} ${n === 1 ? "okrese" : "okresoch"}`
      : "mimo hôr zatiaľ pokojnejšie";
  } else if (data.kind === "rain") {
    for (const s of data.stations) {
      const seen = s.values.slice(0, i + 1).filter((v) => v != null);
      if (!seen.length) continue;
      const sum = seen.reduce<number>((a, v) => a + v!, 0);
      dot(s, sum, mm(sum), pick(RAIN_COLORS, sum) ?? QUIET, sum >= 1);
    }
    fillDistricts(view, view.dots, (v) => pick(RAIN_COLORS, v));
    const best = Math.max(0, ...view.dots.map((d) => d.value));
    view.note = `${frame == null ? "najvyšší úhrn" : "najviac doteraz"} ${mm(best)} mm`;
  } else {
    const all = data.stations.flatMap((s) =>
      s.mountain ? [] : s.values.flatMap((v) => (v == null ? [] : [v])),
    );
    const cold = Math.min(...all) <= 0 && Math.max(...all) < 15;
    const color = (v: number) => hex(colorAt(HEAT_SCALES.temp, v));
    const low: StoryDot[] = [];
    for (const s of data.stations) {
      const seen = s.values.flatMap((v) => (v == null ? [] : [v]));
      const v = frame != null ? s.values[i] : cold ? Math.min(...seen) : Math.max(...seen);
      if (v == null || !Number.isFinite(v)) continue;
      dot(s, v, String(Math.round(v)).replace(/^-0$/, "0").replace("-", "−"), color(v), true);
      if (!s.mountain) low.push(view.dots.at(-1)!);
    }
    fillDistricts(view, low, color);
    view.note =
      frame == null
        ? cold
          ? "najnižšie teploty za celé obdobie"
          : "najvyššie teploty za celé obdobie"
        : `priemer staníc ${dec(data.series[i]!)} °C`;
    view.dots = labelOrder(data, view.dots);
    return view;
  }
  view.dots.sort((a, b) => b.value - a.value);
  return view;
}

/**
 * Poradie popisov teplôt: striedavo najchladnejšie a najteplejšie miesta celého obdobia.
 * Nezávisí od snímky, aby čísla počas prehrávania nepreskakovali.
 */
function labelOrder(data: StoryData, dots: StoryDot[]): StoryDot[] {
  const mean = new Map(
    data.stations.map((s) => {
      const seen = s.values.flatMap((v) => (v == null ? [] : [v]));
      return [s.id, seen.reduce((a, b) => a + b, 0) / (seen.length || 1)];
    }),
  );
  const sorted = [...dots].sort((a, b) => mean.get(a.id)! - mean.get(b.id)!);
  const out: StoryDot[] = [];
  for (let i = 0, j = sorted.length - 1; i <= j; i++, j--) {
    out.push(sorted[i]!);
    if (i !== j) out.push(sorted[j]!);
  }
  return out;
}

/** Farba okresu je odhad z okolitých staníc (váha podľa vzdialenosti). */
type Point = { lat: number; lon: number; value: number };
function fillDistricts(view: StoryView, dots: Point[], color: (v: number) => string | undefined) {
  if (!dots.length) return;
  for (const c of DISTRICT_CENTERS) {
    let sum = 0;
    let weight = 0;
    for (const d of dots) {
      const w = 1 / ((d.lat - c.lat) ** 2 + ((d.lon - c.lon) * 0.66) ** 2 + 0.001) ** 1.5;
      sum += d.value * w;
      weight += w;
    }
    const fill = color(sum / weight);
    if (fill) view.fills[c.name] = fill;
  }
}

/** Poradie posledného momentu, ktorý sa do konca snímky už stal; -1 = žiadny. */
export function momentAt(data: StoryData, frame: number): number {
  const end = Date.parse(data.times[frame]!);
  return data.moments.filter((m) => Date.parse(m.at) <= end).length - 1;
}
export function frameOfMoment(data: StoryData, at: string): number {
  const i = data.times.findIndex((t) => Date.parse(at) <= Date.parse(t));
  return i < 0 ? data.times.length - 1 : i;
}

/** Farba písma na farebnom štítku: na svetlom tmavá, na tmavom biela. */
export function textOn(color: string): string {
  const part = (i: number) => parseInt(color.slice(i, i + 2), 16);
  return 0.299 * part(1) + 0.587 * part(3) + 0.114 * part(5) > 125 ? "#0b1422" : "#ffffff";
}

/** Vyberie popisy, ktoré sa navzájom neprekryjú (súradnice sú už v bodoch obrázka). */
export function spreadLabels<T extends { x: number; y: number }>(
  items: T[],
  gap: { x: number; y: number },
  most: number,
): T[] {
  const out: T[] = [];
  for (const d of items) {
    if (out.length >= most) break;
    if (!out.some((o) => Math.abs(o.x - d.x) < gap.x && Math.abs(o.y - d.y) < gap.y)) out.push(d);
  }
  return out;
}
