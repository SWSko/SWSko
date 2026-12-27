/**
 * Podklady pre AI článok: ALADIN, ICON-EU, Priemer SWS a výškové polia na najbližšie dni.
 * Beží v prehliadači aj na serveri. Open-Meteo server často odmieta (429), preto odpoveď
 * sťahuje prehliadač admina alebo GitHub Actions.
 */
import { ARTICLE_REGIONS, type ArticleRegionId } from "@/lib/article-regions";
import {
  fetchAladinDistricts,
  fetchIconDistricts,
  type AladinDistricts,
} from "@/lib/district-forecast.data";
import {
  ALADIN_MODEL,
  EVAL_MODELS,
  EVAL_STATIONS,
  ICON_EU_MODEL,
  OWN_MODELS,
  bratislavaDay,
  meanForecasts,
  type ForecastEvalRow,
} from "@/lib/forecast-eval";
import { DEFAULT_ARTICLE_OPTIONS, districtLabel } from "@/lib/ai-article-options";
import { fetchUpperFrame, fetchUpperMeta } from "@/lib/upper-data";
import { sampleField, type UpperFrame, type UpperGrid, type UpperMeta } from "@/lib/upper-temp";

/** Vlastný model starší ako toto (h) sa do článku nepoužije. */
const MAX_RUN_AGE_H = 36;

export type Range = [number, number];
export type Confidence = "vysoká" | "stredná" | "nízka";
export type SourceValues = {
  /** rozpätie medzi stanicami oblasti */
  tmax: Range | null;
  tmin: Range | null;
  precip: Range | null;
  /** najsilnejší náraz v oblasti, km/h */
  gust: number | null;
  /** najviac nového snehu v oblasti, cm */
  snow: number | null;
};
export type DayPart = {
  cast: "noc 0–6 h" | "ráno 6–12 h" | "popoludnie 12–18 h" | "večer 18–24 h";
  t: Range | null;
  /** priemer a maximum úhrnu v oblasti, mm */
  zrazky: Range | null;
  oblacnost: number | null;
  /** hranica sneženia, m n. m. */
  hranicaSnezenia: Range | null;
};
export type RegionDay = {
  date: string;
  aladin: SourceValues | null;
  iconEu: SourceValues | null;
  priemerSws: SourceValues | null;
  oblacnost: number | null;
  smerVetra: string | null;
  /** hodín s mrznúcimi zrážkami (najviac v oblasti) */
  mrznuce: number;
  priebeh: DayPart[];
  /** rozdiel medzi modelmi: najvyšší mínus najnižší priemer oblasti */
  rozdiel: { teplota: number | null; zrazky: number | null; modely: number };
  istota: Confidence;
};
/** Hodnoty okresu na deň: [ALADIN, ICON-EU], null = model deň nepokrýva. */
type Pair = [number | null, number | null];
export type DistrictDay = {
  date: string;
  tmin: Pair;
  tmax: Pair;
  zrazky: Pair;
  sneh: Pair;
  narazy: Pair;
  mrznuce: number;
  /** krátky zápis po 6 hodinách */
  priebeh: string[];
};
export type DistrictInput = { name: string; days: DistrictDay[] };
export type UpperPoint = {
  cas: string;
  t850: number | null;
  t500: number | null;
  gph500: number | null;
  tlak: number | null;
  prudenie500: string | null;
};
export type PressureCenter = { typ: "níž" | "výš"; hPa: number; lat: number; lon: number };
export type ArticleInput = {
  days: string[];
  runs: { aladin: string | null; iconEu: string | null; vyska: string | null };
  regions: Array<{ id: ArticleRegionId; name: string; area: string; days: RegionDay[] }>;
  /** len okresy vybrané v okne generátora */
  districts?: DistrictInput[];
  upper: {
    slovensko: UpperPoint[];
    /** teplota v 850 hPa o 12 UTC podľa jednotlivých modelov */
    t850Modely: Array<{ date: string; hodnoty: Record<string, number> }>;
    tlakoveUtvary: Array<{ date: string; utvary: PressureCenter[] }>;
  };
};

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const nums = (list: Array<number | null | undefined>) =>
  list.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
const r1 = (v: number) => Math.round(v * 10) / 10;
const mean = (list: number[]) =>
  list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
const max = (list: number[]) => (list.length ? Math.max(...list) : null);
const range = (list: Array<number | null | undefined>): Range | null => {
  const v = nums(list);
  return v.length ? [r1(Math.min(...v)), r1(Math.max(...v))] : null;
};
const spread = (list: number[]) =>
  list.length > 1 ? r1(Math.max(...list) - Math.min(...list)) : null;

const DIRS = [
  "severný",
  "severovýchodný",
  "východný",
  "juhovýchodný",
  "južný",
  "juhozápadný",
  "západný",
  "severozápadný",
];
/** Smer, odkiaľ fúka (stupne) → prídavné meno. */
export const windName = (deg: number) => DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;

/** Priemerný smer cez vektory (350° a 10° je sever, nie juh); null pri rozbiehavých smeroch. */
export function meanDirection(degs: number[]): number | null {
  const x = mean(degs.map((d) => Math.sin((d * Math.PI) / 180)));
  const y = mean(degs.map((d) => Math.cos((d * Math.PI) / 180)));
  if (x == null || y == null || Math.hypot(x, y) < 0.5) return null;
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

/**
 * Istota predpovede dňa. Rozdiely sa merajú medzi priemermi oblasti v jednotlivých modeloch;
 * bez ALADIN-u (tretí deň) alebo pri málo modeloch nie je nikdy „vysoká“.
 */
export function confidence(
  temp: number | null,
  precip: number | null,
  models: number,
  hasAladin: boolean,
): Confidence {
  if (temp == null || precip == null || models < 3) return "nízka";
  if (temp > 5 || precip > 12) return "nízka";
  return temp <= 3 && precip <= 4 && hasAladin ? "vysoká" : "stredná";
}

const OPEN_METEO_MODELS = EVAL_MODELS.filter((m) => !OWN_MODELS.includes(m.id)).map((m) => m.id);
const DAILY = {
  tmax: "temperature_2m_max",
  tmin: "temperature_2m_min",
  precip: "precipitation_sum",
  gust: "wind_gusts_10m_max",
  cloud: "cloud_cover_mean",
  dir: "wind_direction_10m_dominant",
} as const;

export const articleDays = (now: Date, count = DEFAULT_ARTICLE_OPTIONS.days) =>
  Array.from({ length: count }, (_, i) => bratislavaDay(now, i + 1));

/** Denné hodnoty modelov pre Priemer SWS v bodoch staníc na dni článku. */
export function articleOpenMeteoUrl(now: Date, count?: number): string {
  const days = articleDays(now, count);
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${EVAL_STATIONS.map((s) => s.lat).join(",")}` +
    `&longitude=${EVAL_STATIONS.map((s) => s.lon).join(",")}` +
    `&daily=${Object.values(DAILY).join(",")}&models=${OPEN_METEO_MODELS.join(",")}` +
    `&timezone=Europe%2FBratislava&start_date=${days[0]}&end_date=${days.at(-1)}&wind_speed_unit=kmh`
  );
}

type Row = ForecastEvalRow & { cloud?: number | null; dir?: number | null };

export function openMeteoArticleRows(json: unknown, days: string[]): Row[] {
  const list = (Array.isArray(json) ? json : [json]) as Array<{
    daily?: Record<string, unknown[]>;
  } | null>;
  return EVAL_STATIONS.flatMap((station, i) => {
    const daily = list[i]?.daily ?? {};
    const times = (daily["time"] as string[] | undefined) ?? [];
    return days.flatMap((date) => {
      const at = times.indexOf(date);
      if (at < 0) return [];
      return OPEN_METEO_MODELS.flatMap((model) => {
        const get = (k: keyof typeof DAILY) => num(daily[`${DAILY[k]}_${model}`]?.[at]);
        const row: Row = {
          date,
          stationId: station.id,
          model,
          tmax: get("tmax"),
          tmin: get("tmin"),
          precip: get("precip"),
          gust: get("gust"),
          cloud: get("cloud"),
          dir: get("dir"),
        };
        return row.tmax == null && row.precip == null ? [] : [row];
      });
    });
  });
}

type OwnDay = {
  date: string;
  tmax: number | null;
  tmin: number | null;
  precip: number | null;
  snow?: number | null;
  frz?: number | null;
  gust: number | null;
};
type OwnData = AladinDistricts & { stations?: Array<{ id: number; days: OwnDay[] }> };

const fresh = (d: OwnData | null, now: Date) =>
  d && now.getTime() - Date.parse(d.run) < MAX_RUN_AGE_H * 3_600_000 ? d : null;

const ownRows = (d: OwnData | null, model: string, days: string[]): Row[] =>
  (d?.stations ?? []).flatMap((s) =>
    s.days
      .filter((x) => days.includes(x.date))
      .map((x) => ({
        date: x.date,
        stationId: s.id,
        model,
        tmax: num(x.tmax),
        tmin: num(x.tmin),
        precip: num(x.precip),
        gust: num(x.gust),
      })),
  );

const PARTS: Array<DayPart["cast"]> = [
  "noc 0–6 h",
  "ráno 6–12 h",
  "popoludnie 12–18 h",
  "večer 18–24 h",
];

/** Priebeh dňa po 6 hodinách z hodinových hodnôt okresných miest oblasti. */
function dayParts(
  d: OwnData | null,
  /** hranicu sneženia má len ICON-EU */
  icon: OwnData | null,
  date: string,
  districts: readonly string[],
): DayPart[] {
  const h = d?.hourly;
  if (!h) return [];
  return PARTS.flatMap((cast, p) => {
    const idx = h.times.flatMap((t, k) =>
      t.startsWith(date) && Math.floor(Number(t.slice(11, 13)) / 6) === p ? [k] : [],
    );
    if (idx.length < 6) return [];
    const at = (key: "t" | "p" | "n") =>
      districts.map((name) => nums(idx.map((k) => h.districts[name]?.[key]?.[k])));
    const snowLine = (icon?.hourly?.times ?? []).flatMap((t, k) =>
      t.startsWith(date) && Math.floor(Number(t.slice(11, 13)) / 6) === p
        ? districts.map((name) => icon!.hourly!.districts[name]?.l?.[k])
        : [],
    );
    const sums = at("p").flatMap((v) => (v.length ? [v.reduce((a, b) => a + b, 0)] : []));
    const cloud = mean(at("n").flat());
    return [
      {
        cast,
        t: range(at("t").flat()),
        zrazky: sums.length ? ([r1(mean(sums)!), r1(Math.max(...sums))] as Range) : null,
        oblacnost: cloud == null ? null : Math.round(cloud),
        hranicaSnezenia: range(nums(snowLine).map((v) => Math.round(v / 50) * 50)),
      },
    ];
  });
}

/** Spojí modely do prehľadu oblasť × deň vrátane rozdielov medzi modelmi. */
export function buildRegions(
  days: string[],
  aladin: OwnData | null,
  icon: OwnData | null,
  others: Row[],
): ArticleInput["regions"] {
  const rows: Row[] = [
    ...ownRows(aladin, ALADIN_MODEL, days),
    ...ownRows(icon, ICON_EU_MODEL, days),
    ...others,
  ];
  const means = meanForecasts(rows);
  return ARTICLE_REGIONS.map(({ id, name, area, stations, districts }) => {
    const ids: readonly number[] = stations;
    const values = (list: Row[], own: OwnData | null): SourceValues | null => {
      if (!list.length) return null;
      const snow = max(
        nums(
          (own?.stations ?? [])
            .filter((s) => ids.includes(s.id))
            .flatMap((s) => s.days.filter((d) => d.date === list[0]!.date).map((d) => d.snow)),
        ),
      );
      const gust = max(nums(list.map((r) => r.gust)));
      return {
        tmax: range(list.map((r) => r.tmax)),
        tmin: range(list.map((r) => r.tmin)),
        precip: range(list.map((r) => r.precip)),
        gust: gust == null ? null : Math.round(gust),
        snow: snow == null ? null : r1(snow),
      };
    };
    return {
      id,
      name,
      area,
      days: days.map((date): RegionDay => {
        const here = rows.filter((r) => r.date === date && ids.includes(r.stationId));
        const of = (model: string) => here.filter((r) => r.model === model);
        const models = [...new Set(here.map((r) => r.model))];
        const perModel = (key: "tmax" | "tmin" | "precip") =>
          nums(models.map((m) => mean(nums(of(m).map((r) => r[key])))));
        const temp = max(nums([spread(perModel("tmax")), spread(perModel("tmin"))]));
        const precip = spread(perModel("precip"));
        const cloud = mean(nums(here.map((r) => r.cloud)));
        const dir = meanDirection(nums(here.map((r) => r.dir)));
        const frz = [aladin, icon].flatMap((own) =>
          (own?.districts ?? [])
            .filter((d) => (districts as readonly string[]).includes(d.name))
            .flatMap((d) => (d.days as OwnDay[]).filter((x) => x.date === date).map((x) => x.frz)),
        );
        const hasAladin = of(ALADIN_MODEL).length > 0;
        return {
          date,
          aladin: values(of(ALADIN_MODEL), aladin),
          iconEu: values(of(ICON_EU_MODEL), icon),
          priemerSws: values(
            means.filter((r) => r.date === date && ids.includes(r.stationId)),
            null,
          ),
          oblacnost: cloud == null ? null : Math.round(cloud),
          smerVetra: dir == null ? null : windName(dir),
          mrznuce: max(nums(frz)) ?? 0,
          priebeh: dayParts(hasAladin ? aladin : icon, icon, date, districts),
          rozdiel: { teplota: temp, zrazky: precip, modely: models.length },
          istota: confidence(temp, precip, models.length, hasAladin),
        };
      }),
    };
  });
}

/** Okresné mestá z ALADIN-u a ICON-EU v úspornom zápise (môže ich byť aj vyše sedemdesiat). */
export function buildDistricts(
  names: string[],
  days: string[],
  aladin: OwnData | null,
  icon: OwnData | null,
): DistrictInput[] {
  const find = (own: OwnData | null, name: string, date: string) =>
    (own?.districts.find((d) => d.name === name)?.days as OwnDay[] | undefined)?.find(
      (x) => x.date === date,
    );
  return names.map((name) => ({
    name: districtLabel(name),
    days: days.map((date): DistrictDay => {
      const a = find(aladin, name, date);
      const i = find(icon, name, date);
      const pair = (key: Exclude<keyof OwnDay, "date">): Pair => {
        const of = (d: OwnDay | undefined) => {
          const v = num(d?.[key]);
          return v == null ? null : r1(v);
        };
        return [of(a), of(i)];
      };
      return {
        date,
        tmin: pair("tmin"),
        tmax: pair("tmax"),
        zrazky: pair("precip"),
        sneh: pair("snow"),
        narazy: pair("gust"),
        mrznuce: max(nums(pair("frz"))) ?? 0,
        priebeh: dayParts(a ? aladin : icon, icon, date, [name]).map((p) =>
          [
            p.cast,
            p.t && `${p.t[0]} až ${p.t[1]} °C`,
            p.zrazky && `${p.zrazky[1]} mm`,
            p.oblacnost != null && `obl. ${p.oblacnost} %`,
            p.zrazky?.[1] && p.hranicaSnezenia && `HS ${p.hranicaSnezenia.join("–")} m`,
          ]
            .filter(Boolean)
            .join(", "),
        ),
      };
    }),
  }));
}

/** Stred Slovenska pre hodnoty z výškových polí. */
const SK = { lat: 48.7, lon: 19.5 };

/** Smer prúdenia z gradientu geopotenciálu (geostrofický vietor na severnej pologuli). */
export function flowDirection(g: UpperGrid, gh: Float32Array, lat: number, lon: number) {
  const at = (la: number, lo: number) => sampleField(g, gh, la, lo);
  const [n, s, e, w] = [at(lat + 1, lon), at(lat - 1, lon), at(lat, lon + 1), at(lat, lon - 1)];
  if (n == null || s == null || e == null || w == null) return null;
  const dy = n - s;
  const dx = (e - w) / Math.cos((lat * Math.PI) / 180);
  if (Math.hypot(dx, dy) < 0.5) return null;
  // vietor fúka tak, že nižšie hodnoty má po ľavej ruke: u ~ −dy, v ~ dx
  return ((Math.atan2(dy, -dx) * 180) / Math.PI + 360) % 360;
}

/** Najvýraznejšie tlakové níže a výše nad Európou (extrém v okruhu ±5°). */
export function pressureCenters(g: UpperGrid, msl: Float32Array): PressureCenter[] {
  const reach = Math.round(5 / g.d);
  const found: PressureCenter[] = [];
  const row = (lat: number) => Math.round((lat - g.lat0) / g.d);
  const col = (lon: number) => Math.round((lon - g.lon0) / g.d);
  for (let y = Math.max(row(36), reach); y <= Math.min(row(68), g.ny - 1 - reach); y++)
    for (let x = Math.max(col(-28), reach); x <= Math.min(col(38), g.nx - 1 - reach); x++) {
      const v = msl[y * g.nx + x]!;
      if (!Number.isFinite(v)) continue;
      let low = v < 1012;
      let high = v > 1018;
      for (let j = -reach; j <= reach && (low || high); j++)
        for (let i = -reach; i <= reach && (low || high); i++) {
          if (!i && !j) continue;
          const o = msl[(y + j) * g.nx + x + i]!;
          const earlier = j < 0 || (j === 0 && i < 0);
          if (o < v || (o === v && earlier)) low = false;
          if (o > v || (o === v && earlier)) high = false;
        }
      if (low || high)
        found.push({
          typ: low ? "níž" : "výš",
          hPa: Math.round(v),
          lat: Math.round(g.lat0 + y * g.d),
          lon: Math.round(g.lon0 + x * g.d),
        });
    }
  const lows = found.filter((c) => c.typ === "níž").sort((a, b) => a.hPa - b.hPa);
  const highs = found.filter((c) => c.typ === "výš").sort((a, b) => b.hPa - a.hPa);
  return [...lows.slice(0, 3), ...highs.slice(0, 2)];
}

/** Index snímky s daným časom platnosti (`2026-12-28T12`), −1 ak v behu nie je. */
export const frameAt = (meta: UpperMeta, hour: string) =>
  meta.times.findIndex((t) => t.startsWith(hour));

async function upperInput(days: string[]): Promise<{ run: string | null } & ArticleInput["upper"]> {
  const metas = await Promise.all(
    (["icon", "ecmwf", "gfs"] as const).map((m) => fetchUpperMeta(m).catch(() => null)),
  );
  const frame = async (meta: UpperMeta | null, level: 850 | 500, hour: string) => {
    const i = meta?.base ? frameAt(meta, hour) : -1;
    return i < 0 ? null : fetchUpperFrame(meta!, level, i).catch(() => null);
  };
  const val = (m: UpperMeta, f: UpperFrame | null, key: keyof UpperFrame) => {
    const v = f && sampleField(m.grid, f[key], SK.lat, SK.lon);
    return v == null ? null : r1(v);
  };
  const [icon, ...rest] = metas;
  const hours = days.flatMap((d) => [`${d}T00`, `${d}T12`]);
  const main = await Promise.all(
    hours.map(async (hour) => ({
      hour,
      f850: await frame(icon!, 850, hour),
      f500: await frame(icon!, 500, hour),
    })),
  );
  const t850Modely = await Promise.all(
    days.map(async (date) => {
      const hodnoty: Record<string, number> = {};
      const own = icon && val(icon, main.find((x) => x.hour === `${date}T12`)!.f850, "t");
      if (own != null) hodnoty["ICON"] = own;
      await Promise.all(
        rest.map(async (meta) => {
          const v = meta && val(meta, await frame(meta, 850, `${date}T12`), "t");
          if (meta && v != null) hodnoty[meta.model.toUpperCase()] = v;
        }),
      );
      return { date, hodnoty };
    }),
  );
  return {
    run: icon?.init ?? null,
    slovensko: !icon
      ? []
      : main
          .filter((x) => x.f850 || x.f500)
          .map(({ hour, f850, f500 }) => {
            const dir = f500 && flowDirection(icon.grid, f500.gh, SK.lat, SK.lon);
            return {
              cas: `${hour} UTC`,
              t850: val(icon, f850, "t"),
              t500: val(icon, f500, "t"),
              gph500: val(icon, f500, "gh"),
              tlak: val(icon, f850 ?? f500, "msl"),
              prudenie500: dir == null ? null : windName(dir),
            };
          }),
    t850Modely,
    tlakoveUtvary: !icon
      ? []
      : days.flatMap((date) => {
          const f = main.find((x) => x.hour === `${date}T12`)!;
          const msl = (f.f850 ?? f.f500)?.msl;
          return msl ? [{ date, utvary: pressureCenters(icon.grid, msl) }] : [];
        }),
  };
}

/** Stiahne a pripraví všetky podklady; `openMeteo` = odpoveď pre `articleOpenMeteoUrl(now)`. */
export async function collectArticleInput(
  now: Date,
  openMeteo: unknown,
  options: { days: number; districts: string[] } = DEFAULT_ARTICLE_OPTIONS,
): Promise<ArticleInput> {
  const days = articleDays(now, options.days);
  const others = openMeteoArticleRows(openMeteo, days);
  if (!others.length) throw new Error("Chýbajú dáta modelov pre Priemer SWS. Skús to o chvíľu.");
  const [rawAladin, rawIcon, upper] = await Promise.all([
    fetchAladinDistricts(),
    fetchIconDistricts(),
    upperInput(days),
  ]);
  const aladin = fresh(rawAladin as OwnData | null, now);
  const icon = fresh(rawIcon as OwnData | null, now);
  if (!aladin || !icon)
    throw new Error(`Model ${aladin ? "ICON-EU" : "ALADIN"} nemá čerstvý beh. Skús to neskôr.`);
  const { run, ...fields } = upper;
  return {
    days,
    runs: { aladin: aladin.run, iconEu: icon.run, vyska: run },
    regions: buildRegions(days, aladin, icon, others),
    ...(options.districts.length && {
      districts: buildDistricts(options.districts, days, aladin, icon),
    }),
    upper: fields,
  };
}
