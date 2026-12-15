/**
 * AI obrázok z meraní (administrácia): zadanie → stanice, veličina, obdobie → graf v štýle SWS.
 * Modul je bezpečný pre prehliadač aj server; AI vyberá len parametre, hodnoty sú vždy z meraní.
 */
import { SHMU_STATIONS, type ShmuStation } from "@/lib/shmu-stations";

export const AI_CHART_VARIABLES = {
  temp: { label: "Teplota vzduchu", short: "teplota", unit: "°C", kind: "line" },
  dew: { label: "Rosný bod", short: "rosný bod", unit: "°C", kind: "line" },
  wind: { label: "Priemerný vietor a nárazy", short: "vietor", unit: "km/h", kind: "line" },
  gust: { label: "Nárazy vetra", short: "nárazy", unit: "km/h", kind: "line" },
  pressure: { label: "Tlak vzduchu na stanici", short: "tlak", unit: "hPa", kind: "line" },
  humidity: { label: "Relatívna vlhkosť", short: "vlhkosť", unit: "%", kind: "line" },
  rain: { label: "Zrážky po hodinách", short: "zrážky", unit: "mm", kind: "bar" },
  snow: { label: "Výška snehu", short: "sneh", unit: "cm", kind: "line" },
} as const;
export type AiChartVariable = keyof typeof AI_CHART_VARIABLES;
export const AI_CHART_VARIABLE_IDS = Object.keys(AI_CHART_VARIABLES) as AiChartVariable[];

/** História staníc siaha približne 48 h dozadu. */
export const AI_CHART_MAX_HOURS = 48;
export const AI_CHART_MAX_STATIONS = 4;
export const AI_CHART_HOURS = [1, 3, 6, 12, 24, 36, 48] as const;

export const AI_CHART_KINDS = {
  line: "Čiarový",
  area: "Plošný",
  bar: "Stĺpcový (po hodinách)",
  combo: "Kombinovaný (2 veličiny)",
  ranking: "Rebríček staníc",
  map: "Mapa Slovenska",
} as const;
export type AiChartKind = keyof typeof AI_CHART_KINDS;
export const AI_CHART_KIND_IDS = Object.keys(AI_CHART_KINDS) as AiChartKind[];
/** Typy, ktoré zobrazujú všetky stanice naraz (hodnota za obdobie podľa štatistiky). */
export const isStationsKind = (k: AiChartKind) => k === "ranking" || k === "map";

export const AI_CHART_STATS = {
  max: "maximum",
  min: "minimum",
  avg: "priemer",
  sum: "úhrn",
  last: "posledná hodnota",
} as const;
export type AiChartStat = keyof typeof AI_CHART_STATS;
export const AI_CHART_STAT_IDS = Object.keys(AI_CHART_STATS) as AiChartStat[];

/** Predvolená štatistika pre mapu a rebríček. */
export function defaultStat(v: AiChartVariable): AiChartStat {
  if (v === "rain") return "sum";
  if (v === "gust" || v === "wind") return "max";
  return "last";
}

export const AI_CHART_COLORS = ["#38bdf8", "#fb923c", "#a3e635", "#f472b6", "#facc15", "#c084fc"];

export type AiChartOptions = {
  /** značky maxima a minima pri čiarach */
  markers: boolean;
  /** čísla nad stĺpcami */
  values: boolean;
  /** počet staníc v rebríčku */
  top: number;
  /** bez horských staníc (mapa, rebríček) */
  noMountains: boolean;
  /** vlastná farba prvého radu (null = predvolená) */
  color: string | null;
};

export const DEFAULT_OPTIONS: AiChartOptions = {
  markers: true,
  values: false,
  top: 15,
  noMountains: false,
  color: null,
};

export type AiChartSpec = {
  kind: AiChartKind;
  /** stanice pre časové grafy (mapa a rebríček berú všetky) */
  stations: Array<{ id: number; name: string }>;
  variable: AiChartVariable;
  /** druhá veličina (len kombinovaný graf) */
  variable2: AiChartVariable | null;
  stat: AiChartStat;
  hours: number;
  title: string;
  options: AiChartOptions;
};

/** Riadok histórie stanice (station_history). Vietor a nárazy v m/s. */
export type AiChartRow = {
  measured_at: string;
  temp: number | null;
  wind: number | null;
  gust: number | null;
  pressure: number | null;
  humidity: number | null;
  rain: number | null;
  snow: number | null;
};

export type ChartPoint = { t: number; v: number };
export type ChartSeries = {
  label: string;
  color: string;
  dashed?: boolean;
  /** 1 = pravá os (druhá veličina kombinovaného grafu) */
  axis?: 0 | 1;
  /** kresliť ako stĺpce po hodinách */
  bar?: boolean;
  points: ChartPoint[];
};

export const SERIES_COLORS = ["#38bdf8", "#fb923c", "#a3e635", "#f472b6"];

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Stanica SHMÚ podľa názvu (presne, potom začiatok, potom časť názvu). */
export function findStation(name: string, list: ShmuStation[] = SHMU_STATIONS): ShmuStation | null {
  const n = norm(name);
  if (!n) return null;
  return (
    list.find((s) => norm(s.name) === n) ??
    list.find((s) => norm(s.name).startsWith(n)) ??
    list.find((s) => norm(s.name).includes(n)) ??
    null
  );
}

const clampHours = (h: number) => Math.min(AI_CHART_MAX_HOURS, Math.max(1, Math.round(h)));

/** Množné číslo pre nadpis mapy a rebríčka („Najnižšie teploty…“). */
const PLURAL: Record<AiChartVariable, string> = {
  temp: "teploty",
  dew: "rosné body",
  wind: "rýchlosti vetra",
  gust: "nárazy vetra",
  pressure: "hodnoty tlaku",
  humidity: "hodnoty vlhkosti",
  rain: "úhrny zrážok",
  snow: "výšky snehu",
};

function statAdjective(stat: AiChartStat, v: AiChartVariable): string {
  if (stat === "max") return v === "gust" || v === "wind" ? "Najsilnejšie" : "Najvyššie";
  if (stat === "min") return v === "gust" || v === "wind" ? "Najslabšie" : "Najnižšie";
  if (stat === "avg") return "Priemerné";
  if (stat === "last") return "Aktuálne";
  return "Súčty:";
}

export function statLabel(stat: AiChartStat, v: AiChartVariable): string {
  if (stat === "sum") return v === "rain" ? "úhrn zrážok" : "súčet";
  return AI_CHART_STATS[stat];
}

export function defaultTitle(spec: Omit<AiChartSpec, "title">): string {
  const v = AI_CHART_VARIABLES[spec.variable];
  const period = `za posledných ${spec.hours} h`;
  if (isStationsKind(spec.kind)) {
    const head =
      spec.stat === "sum" && spec.variable === "rain"
        ? `Úhrn zrážok ${period}`
        : spec.stat === "last"
          ? `${statAdjective("last", spec.variable)} ${PLURAL[spec.variable]}`
          : `${statAdjective(spec.stat, spec.variable)} ${PLURAL[spec.variable]} ${period}`;
    return spec.kind === "ranking" ? `${head} – top ${spec.options.top}` : head;
  }
  const where = spec.stations.map((s) => s.name).join(", ");
  if (spec.kind === "combo" && spec.variable2)
    return `${v.short[0]!.toUpperCase()}${v.short.slice(1)} a ${AI_CHART_VARIABLES[spec.variable2].short} – ${where} ${period}`;
  return `${v.label} – ${where} ${period}`;
}

const pickEnum = <T extends string>(ids: readonly T[], v: unknown, fallback: T): T =>
  ids.includes(v as T) ? (v as T) : fallback;

/** Odpoveď AI (alebo iný zdroj) → overené zadanie grafu; null, ak chýba stanica pri časovom grafe. */
export function resolveSpec(raw: {
  kind?: unknown;
  stations?: unknown;
  variable?: unknown;
  variable2?: unknown;
  stat?: unknown;
  hours?: unknown;
  title?: unknown;
  top?: unknown;
  noMountains?: unknown;
}): AiChartSpec | null {
  const names = Array.isArray(raw.stations) ? raw.stations : [];
  const stations: AiChartSpec["stations"] = [];
  for (const n of names) {
    const s = typeof n === "string" ? findStation(n) : null;
    if (s && !stations.some((x) => x.id === s.id)) stations.push({ id: s.id, name: s.name });
  }
  const variable = pickEnum(AI_CHART_VARIABLE_IDS, raw.variable, "temp");
  let kind = pickEnum(AI_CHART_KIND_IDS, raw.kind, "line");
  let variable2 = pickEnum<AiChartVariable | "">(AI_CHART_VARIABLE_IDS, raw.variable2, "") || null;
  if (variable2 === variable) variable2 = null;
  if (kind === "combo" && !variable2) kind = "line";
  if (kind !== "combo") variable2 = null;
  if (!isStationsKind(kind) && !stations.length) return null;
  const hours = clampHours(
    typeof raw.hours === "number" && Number.isFinite(raw.hours) ? raw.hours : 24,
  );
  const top =
    typeof raw.top === "number" && Number.isFinite(raw.top)
      ? Math.min(30, Math.max(3, Math.round(raw.top)))
      : DEFAULT_OPTIONS.top;
  const spec: Omit<AiChartSpec, "title"> = {
    kind,
    stations: stations.slice(0, kind === "combo" ? 1 : AI_CHART_MAX_STATIONS),
    variable,
    variable2,
    stat: pickEnum(AI_CHART_STAT_IDS, raw.stat, defaultStat(variable)),
    hours,
    options: { ...DEFAULT_OPTIONS, top, noMountains: raw.noMountains === true },
  };
  const title =
    typeof raw.title === "string" && raw.title.trim()
      ? raw.title.trim().slice(0, 120)
      : defaultTitle(spec);
  return { ...spec, title };
}

const VARIABLE_WORDS: Array<[AiChartVariable, RegExp]> = [
  ["dew", /\brosn/],
  ["gust", /\bnaraz/],
  ["wind", /\b(vietor|vetr|vetra)/],
  ["pressure", /\btlak/],
  ["humidity", /\bvlhk/],
  ["rain", /\b(zraz|dazd|prs|uhrn)/],
  ["snow", /\bsneh|\bsnez/],
  ["temp", /\bteplot|\bteplo|\bchod/],
];

/** Zadanie bez AI (záloha): stanice podľa začiatku názvu (aj skloňované), kľúčové slová, hodiny. */
export function parsePromptLocally(prompt: string): AiChartSpec | null {
  const p = ` ${norm(prompt)} `;
  const words = p.trim().split(" ");
  const hits: Array<{ s: ShmuStation; at: number }> = [];
  for (const s of SHMU_STATIONS) {
    const parts = norm(s.name)
      .split(" ")
      .filter((w) => w.length >= 3);
    if (!parts.length) continue;
    // každé slovo názvu (bez koncovky) musí byť v zadaní: „Chopku“ = Chopok, „Lomnickom štíte“ = Lomnický Štít
    const idx = parts.map((w) => {
      const stem = w.length > 5 ? w.slice(0, w.length - 2) : w.slice(0, Math.max(4, w.length - 1));
      return words.findIndex((x) => x.startsWith(stem));
    });
    if (idx.every((i) => i >= 0)) hits.push({ s, at: Math.min(...idx) });
  }
  // bez presnej zhody stačí prvé slovo názvu („v Bratislave“ → prvá bratislavská stanica)
  if (!hits.length) {
    for (const s of SHMU_STATIONS) {
      const w = norm(s.name).split(" ")[0] ?? "";
      if (w.length < 4) continue;
      const at = words.findIndex((x) => x.startsWith(w.slice(0, Math.max(4, w.length - 2))));
      if (at >= 0 && !hits.some((h) => h.at === at)) hits.push({ s, at });
    }
  }
  // dlhší názov vyhrá nad kratším v tom istom mieste (napr. „Bratislava - Letisko“ pred „Bratislava“)
  hits.sort((a, b) => a.at - b.at || norm(b.s.name).length - norm(a.s.name).length);
  const seen = new Set<number>();
  const stations = hits.filter((h) => !seen.has(h.at) && seen.add(h.at)).map((h) => h.s.name);
  // veličiny v poradí, v akom sú v zadaní („nárazy vetra“ = len nárazy)
  const vars = VARIABLE_WORDS.map(([v, re]) => ({ v, at: p.search(re) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.v);
  const found = vars.includes("gust") ? vars.filter((v) => v !== "wind") : vars;
  const variable = found[0] ?? "temp";
  const m = p.match(/(\d{1,3})\s*(h|hod|hodin)/);
  const d = p.match(/(\d)\s*(dni|dna|den)/);
  const hours = m ? Number(m[1]) : d ? Number(d[1]) * 24 : /\bnoc/.test(p) ? 12 : 24;
  const kind: AiChartKind = /\bmap/.test(p)
    ? "map"
    : /\b(rebric|top|poradi|najvyss|najnizs|najsilnejs|najteplejs|najchladnejs|najvacs)/.test(p)
      ? "ranking"
      : found.length > 1 && /\bkombin|\sa\s|\bspolu s/.test(p)
        ? "combo"
        : /\bplos/.test(p)
          ? "area"
          : /\bstlp/.test(p)
            ? "bar"
            : "line";
  const stat: AiChartStat | undefined = /\b(minim|najnizs|najchladnejs|mraz)/.test(p)
    ? "min"
    : /\b(maxim|najvyss|najsilnejs|najteplejs|najvacs)/.test(p)
      ? "max"
      : /\bpriemer/.test(p)
        ? "avg"
        : /\b(uhrn|spolu|sucet)/.test(p)
          ? "sum"
          : /\b(teraz|aktualn|posledn[aeu] hodnot)/.test(p)
            ? "last"
            : undefined;
  const top = p.match(/\btop\s*(\d{1,2})/);
  return resolveSpec({
    kind,
    stations,
    variable,
    variable2: found[1],
    stat,
    hours,
    top: top ? Number(top[1]) : undefined,
    noMountains: /\bbez hor/.test(p),
  });
}

/** Rosný bod (°C) z teploty a relatívnej vlhkosti (Magnusov vzorec). */
export function dewPoint(t: number, rh: number): number {
  const a = 17.62;
  const b = 243.12;
  const g = Math.log(Math.max(1, Math.min(100, rh)) / 100) + (a * t) / (b + t);
  return (b * g) / (a - g);
}

const HOUR = 3_600_000;

/** Rady grafu pre jednu stanicu; `end` = koniec obdobia (ms). */
export function stationSeries(
  rows: AiChartRow[],
  variable: AiChartVariable,
  hours: number,
  end: number,
): Array<{ key: "main" | "gust"; points: ChartPoint[] }> {
  const from = end - hours * HOUR;
  const inRange = rows
    .map((r) => ({ r, t: Date.parse(r.measured_at) }))
    .filter(({ t }) => Number.isFinite(t) && t > from && t <= end)
    .sort((a, b) => a.t - b.t);
  const pick = (f: (r: AiChartRow) => number | null): ChartPoint[] =>
    inRange.flatMap(({ r, t }) => {
      const v = f(r);
      return v == null || !Number.isFinite(v) ? [] : [{ t, v }];
    });
  switch (variable) {
    case "temp":
      return [{ key: "main", points: pick((r) => r.temp) }];
    case "dew":
      return [
        {
          key: "main",
          points: pick((r) =>
            r.temp == null || r.humidity == null
              ? null
              : Math.round(dewPoint(r.temp, r.humidity) * 10) / 10,
          ),
        },
      ];
    case "wind":
      return [
        {
          key: "main",
          points: pick((r) => (r.wind == null ? null : Math.round(r.wind * 36) / 10)),
        },
        {
          key: "gust",
          points: pick((r) => (r.gust == null ? null : Math.round(r.gust * 36) / 10)),
        },
      ];
    case "gust":
      return [
        {
          key: "main",
          points: pick((r) => (r.gust == null ? null : Math.round(r.gust * 36) / 10)),
        },
      ];
    case "pressure":
      return [{ key: "main", points: pick((r) => r.pressure) }];
    case "humidity":
      return [{ key: "main", points: pick((r) => r.humidity) }];
    case "snow":
      return [{ key: "main", points: pick((r) => r.snow) }];
    case "rain": {
      // 10-minútové úhrny → súčet za hodinu (bod na konci hodiny)
      const byHour = new Map<number, number>();
      for (const { t, v } of pick((r) => r.rain)) {
        const h = Math.ceil(t / HOUR) * HOUR;
        byHour.set(h, (byHour.get(h) ?? 0) + v);
      }
      const points = [...byHour.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([t, v]) => ({ t, v: Math.round(v * 10) / 10 }));
      return [{ key: "main", points }];
    }
  }
}

/** Hodinové hodnoty (bod na konci hodiny): zrážky súčet (už sú), nárazy maximum, inak priemer. */
export function toHourly(points: ChartPoint[], variable: AiChartVariable): ChartPoint[] {
  if (variable === "rain") return points;
  const byHour = new Map<number, number[]>();
  for (const p of points) {
    const h = Math.ceil(p.t / HOUR) * HOUR;
    const list = byHour.get(h);
    if (list) list.push(p.v);
    else byHour.set(h, [p.v]);
  }
  return [...byHour.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, vs]) => ({
      t,
      v:
        Math.round(
          (variable === "gust" ? Math.max(...vs) : vs.reduce((x, y) => x + y, 0) / vs.length) * 10,
        ) / 10,
    }));
}

/** Všetky rady časového grafu pre zadanie (farba podľa stanice, nárazy prerušovane). */
export function buildChartSeries(
  spec: AiChartSpec,
  rowsByStation: Record<number, AiChartRow[]>,
  end: number,
): ChartSeries[] {
  const out: ChartSeries[] = [];
  const first = spec.options.color ?? SERIES_COLORS[0]!;
  const colorAt = (i: number) => (i === 0 ? first : SERIES_COLORS[i % SERIES_COLORS.length]!);
  const asBar = (v: AiChartVariable) =>
    spec.kind === "bar" || (v === "rain" && spec.kind !== "area");

  if (spec.kind === "combo" && spec.variable2) {
    const s = spec.stations[0];
    if (!s) return out;
    const rows = rowsByStation[s.id] ?? [];
    ([spec.variable, spec.variable2] as const).forEach((v, axis) => {
      const parts = stationSeries(rows, v, spec.hours, end);
      parts.forEach((part) => {
        const bar = v === "rain";
        out.push({
          label:
            v === "wind"
              ? part.key === "gust"
                ? "nárazy"
                : "priemerný vietor"
              : AI_CHART_VARIABLES[v].label,
          color: axis === 0 ? (part.key === "gust" ? SERIES_COLORS[2]! : first) : SERIES_COLORS[1]!,
          dashed: part.key === "gust",
          axis: axis as 0 | 1,
          bar,
          points: part.points,
        });
      });
    });
    return out;
  }

  const multi = spec.stations.length > 1;
  spec.stations.forEach((s, i) => {
    for (const part of stationSeries(rowsByStation[s.id] ?? [], spec.variable, spec.hours, end)) {
      const isGust = part.key === "gust";
      const what = spec.variable === "wind" ? (isGust ? "nárazy" : "priemerný vietor") : "";
      const bar = asBar(spec.variable);
      out.push({
        label: [multi || !what ? s.name : "", what].filter(Boolean).join(" – ") || s.name,
        color: spec.variable === "wind" && !multi && isGust ? SERIES_COLORS[1]! : colorAt(i),
        dashed: multi && isGust,
        bar,
        points: bar ? toHourly(part.points, isGust ? "gust" : spec.variable) : part.points,
      });
    }
  });
  return out;
}

export type StationValue = {
  id: number;
  name: string;
  lat: number;
  lon: number;
  value: number;
  /** čas extrému alebo poslednej hodnoty (ms), pri priemere a úhrne null */
  t: number | null;
};

/** Hodnota každej stanice za obdobie podľa štatistiky (mapa, rebríček). */
export function aggregateStations(
  rowsByStation: Record<number, AiChartRow[]>,
  variable: AiChartVariable,
  stat: AiChartStat,
  hours: number,
  end: number,
  list: ShmuStation[] = SHMU_STATIONS,
): StationValue[] {
  const out: StationValue[] = [];
  for (const st of list) {
    const rows = rowsByStation[st.id];
    if (!rows?.length) continue;
    // pri vetre sa na mape a v rebríčku berie priemerný vietor (nárazy majú vlastnú veličinu)
    const points = stationSeries(rows, variable, hours, end)[0]?.points ?? [];
    const ss = seriesStats(points);
    if (!ss) continue;
    const pick: { value: number; t: number | null } =
      stat === "max"
        ? { value: ss.max.v, t: ss.max.t }
        : stat === "min"
          ? { value: ss.min.v, t: ss.min.t }
          : stat === "last"
            ? { value: ss.last.v, t: ss.last.t }
            : stat === "sum"
              ? { value: ss.sum, t: null }
              : { value: Math.round((ss.sum / points.length) * 10) / 10, t: null };
    out.push({ id: st.id, name: st.name, lat: st.lat, lon: st.lon, ...pick });
  }
  return out;
}

/** Zoradenie pre rebríček: pri minime od najnižšej hodnoty, inak od najvyššej. */
export function rankStations(values: StationValue[], stat: AiChartStat): StationValue[] {
  return [...values].sort((a, b) => (stat === "min" ? a.value - b.value : b.value - a.value));
}

export type SeriesStats = { min: ChartPoint; max: ChartPoint; last: ChartPoint; sum: number };

export function seriesStats(points: ChartPoint[]): SeriesStats | null {
  if (!points.length) return null;
  let min = points[0]!;
  let max = points[0]!;
  let sum = 0;
  for (const p of points) {
    if (p.v < min.v) min = p;
    if (p.v > max.v) max = p;
    sum += p.v;
  }
  return { min, max, last: points[points.length - 1]!, sum: Math.round(sum * 10) / 10 };
}

/** Pekné hodnoty osi Y (krok 1, 2, 2,5 alebo 5 × 10^n). */
export function niceTicks(lo: number, hi: number, count = 6): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [];
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const raw = (hi - lo) / Math.max(1, count - 1);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v <= hi + step * 1e-6; v += step)
    out.push(Math.round(v * 1e6) / 1e6);
  if (out[out.length - 1]! < hi) out.push(out[out.length - 1]! + step);
  return out;
}
