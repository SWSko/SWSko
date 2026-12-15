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

export type AiChartSpec = {
  stations: Array<{ id: number; name: string }>;
  variable: AiChartVariable;
  hours: number;
  title: string;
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

export function defaultTitle(spec: Omit<AiChartSpec, "title">): string {
  const v = AI_CHART_VARIABLES[spec.variable].label;
  const where = spec.stations.map((s) => s.name).join(", ");
  return `${v} – ${where} za posledných ${spec.hours} h`;
}

/** Odpoveď AI (alebo iný zdroj) → overené zadanie grafu; null, ak nie je známa stanica. */
export function resolveSpec(raw: {
  stations?: unknown;
  variable?: unknown;
  hours?: unknown;
  title?: unknown;
}): AiChartSpec | null {
  const names = Array.isArray(raw.stations) ? raw.stations : [];
  const stations: AiChartSpec["stations"] = [];
  for (const n of names) {
    const s = typeof n === "string" ? findStation(n) : null;
    if (s && !stations.some((x) => x.id === s.id)) stations.push({ id: s.id, name: s.name });
  }
  if (!stations.length) return null;
  const variable = AI_CHART_VARIABLE_IDS.includes(raw.variable as AiChartVariable)
    ? (raw.variable as AiChartVariable)
    : "temp";
  const hours = clampHours(
    typeof raw.hours === "number" && Number.isFinite(raw.hours) ? raw.hours : 24,
  );
  const spec = { stations: stations.slice(0, AI_CHART_MAX_STATIONS), variable, hours };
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
  const variable = VARIABLE_WORDS.find(([, re]) => re.test(p))?.[0] ?? "temp";
  const m = p.match(/(\d{1,3})\s*(h|hod|hodin)/);
  const d = p.match(/(\d)\s*(dni|dna|den)/);
  const hours = m ? Number(m[1]) : d ? Number(d[1]) * 24 : /\b(den|dna|dnes)\b/.test(p) ? 24 : 24;
  return resolveSpec({ stations, variable, hours });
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

/** Všetky rady grafu pre zadanie (farba podľa stanice, nárazy prerušovane). */
export function buildChartSeries(
  spec: AiChartSpec,
  rowsByStation: Record<number, AiChartRow[]>,
  end: number,
): ChartSeries[] {
  const out: ChartSeries[] = [];
  const multi = spec.stations.length > 1;
  spec.stations.forEach((s, i) => {
    for (const part of stationSeries(rowsByStation[s.id] ?? [], spec.variable, spec.hours, end)) {
      const isGust = part.key === "gust";
      const what = spec.variable === "wind" ? (isGust ? "nárazy" : "priemerný vietor") : "";
      out.push({
        label: [multi || !what ? s.name : "", what].filter(Boolean).join(" – ") || s.name,
        color:
          spec.variable === "wind" && !multi && isGust
            ? SERIES_COLORS[1]!
            : SERIES_COLORS[i % SERIES_COLORS.length]!,
        dashed: multi && isGust,
        points: part.points,
      });
    }
  });
  return out;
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
