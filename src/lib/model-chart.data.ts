/**
 * Graf modelov pre okres: hodinová teplota a zrážky viacerých modelov v jednom grafe.
 * Open-Meteo (ICON, ECMWF, GFS…) z prehliadača + naše ICON-EU a ALADIN (len okresy SR).
 */
import type { DistrictCenter } from "@/lib/district-centers";
import {
  fetchOwnDistricts,
  type AladinDistricts,
  type OwnModelId,
} from "@/lib/district-forecast.data";
import { openMeteoError } from "@/lib/open-meteo-error";

export type ChartModel = { id: string; label: string; color: string; own?: OwnModelId };

export const CHART_MODELS: ChartModel[] = [
  { id: "icon-eu", label: "ICON-EU", color: "#38bdf8", own: "icon-eu" },
  { id: "aladin", label: "ALADIN", color: "#f472b6", own: "aladin" },
  { id: "ecmwf_ifs025", label: "ECMWF", color: "#fb923c" },
  { id: "gfs_seamless", label: "GFS", color: "#a3e635" },
  { id: "icon_seamless", label: "ICON (glob.)", color: "#818cf8" },
  { id: "icon_d2", label: "ICON-D2", color: "#22d3ee" },
  { id: "meteofrance_arpege_europe", label: "ARPEGE", color: "#facc15" },
  { id: "ukmo_seamless", label: "UKMO", color: "#f87171" },
  { id: "knmi_harmonie_arome_europe", label: "HARMONIE", color: "#2dd4bf" },
];

const OPEN_METEO_IDS = CHART_MODELS.filter((m) => !m.own).map((m) => m.id);

/** Hodnoty modelu podľa miestneho začiatku hodiny „YYYY-MM-DDTHH:00“. */
export type HourSeries = {
  /** teplota (°C) v danej hodine */
  t: Map<string, number>;
  /** zrážky (mm) za hodinu, ktorá daným časom začína */
  p: Map<string, number>;
};

export type ModelChartSource = Record<string, HourSeries>;

/** Posun miestneho kľúča hodiny o `h` hodín (bez ohľadu na zmenu času – stačí pre graf). */
export function shiftHour(key: string, h: number): string {
  const d = new Date(`${key}:00Z`);
  d.setUTCHours(d.getUTCHours() + h);
  return d.toISOString().slice(0, 16);
}

type OpenMeteoHourly = { hourly?: Record<string, Array<number | null> | string[]> };

/** Open-Meteo (viac modelov naraz): zrážky sú za hodinu končiacu časom → posun na začiatok hodiny. */
export function openMeteoSeries(
  json: OpenMeteoHourly,
  ids: string[] = OPEN_METEO_IDS,
): ModelChartSource {
  const h = json.hourly ?? {};
  const times = (h["time"] as string[] | undefined) ?? [];
  const out: ModelChartSource = {};
  for (const id of ids) {
    const temp = h[`temperature_2m_${id}`] as Array<number | null> | undefined;
    const prec = h[`precipitation_${id}`] as Array<number | null> | undefined;
    const s: HourSeries = { t: new Map(), p: new Map() };
    times.forEach((time, i) => {
      const t = temp?.[i];
      const p = prec?.[i];
      if (t != null) s.t.set(time, t);
      if (p != null) s.p.set(shiftHour(time, -1), p);
    });
    if (s.t.size || s.p.size) out[id] = s;
  }
  return out;
}

/** Naše hodinové hodnoty okresného mesta (districts.json): kľúč = začiatok hodiny. */
export function ownSeries(data: AladinDistricts | null, okres: string): HourSeries | null {
  const h = data?.hourly;
  const d = h?.districts[okres];
  if (!h || !d) return null;
  const s: HourSeries = { t: new Map(), p: new Map() };
  h.times.forEach((time, i) => {
    const t = d.t[i];
    const p = d.p[i];
    if (t != null) s.t.set(time, t);
    if (p != null) s.p.set(time, p);
  });
  return s.t.size || s.p.size ? s : null;
}

export type ChartRow = { time: string } & Record<string, number | string | null>;

/**
 * Riadky grafu po hodinách od `startKey` na `hours` hodín. Teplota `t_<id>`,
 * zrážky `p_<id>` = súčet za blok `bucket` hodín (rovnaká hodnota v celom bloku – schodovitá čiara).
 * Blok, kde modelu chýba čo i len hodina, je prázdny (neukáže falošne nízky súčet).
 */
export function chartRows(
  src: ModelChartSource,
  ids: string[],
  startKey: string,
  hours: number,
  bucket: number,
): ChartRow[] {
  const rows: ChartRow[] = [];
  for (let i = 0; i < hours; i++) {
    const time = shiftHour(startKey, i);
    const row: ChartRow = { time };
    const hour = Number(time.slice(11, 13));
    const blockStart = shiftHour(time, -(hour % bucket));
    for (const id of ids) {
      const s = src[id];
      row[`t_${id}`] = s?.t.get(time) ?? null;
      let sum: number | null = 0;
      for (let j = 0; j < bucket; j++) {
        const v = s?.p.get(shiftHour(blockStart, j));
        if (v == null) {
          sum = null;
          break;
        }
        sum += v;
      }
      row[`p_${id}`] = sum == null ? null : Math.round(sum * 10) / 10;
    }
    rows.push(row);
  }
  return rows;
}

/** Posledná hodina, pre ktorú má model teplotu (dosah predpovede). */
export function modelReach(s: HourSeries | undefined): string | null {
  if (!s?.t.size) return null;
  let last = "";
  for (const k of s.t.keys()) if (k > last) last = k;
  return last;
}

/** Miestny kľúč aktuálnej hodiny v Bratislave. */
export function currentHourKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).format(now);
  // „2026-12-15 18“
  return `${parts.slice(0, 10)}T${parts.slice(11, 13)}:00`;
}

/** Všetky modely pre bod okresu; vlastné modely len pre SR. */
export async function fetchModelChart(
  center: DistrictCenter,
  okres: string,
  withOwn: boolean,
): Promise<ModelChartSource> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${center.lat}&longitude=${center.lon}` +
    `&hourly=temperature_2m,precipitation&models=${OPEN_METEO_IDS.join(",")}` +
    `&forecast_days=7&timezone=Europe%2FBratislava`;
  const [om, own] = await Promise.all([
    fetch(url, { signal: AbortSignal.timeout(12_000) }).then(async (res) => {
      if (!res.ok) throw await openMeteoError("Graf modelov", res);
      return (await res.json()) as OpenMeteoHourly;
    }),
    withOwn ? fetchOwnDistricts().catch(() => []) : Promise.resolve([]),
  ]);
  const out = openMeteoSeries(om);
  for (const o of own) {
    const s = ownSeries(o.data, okres);
    if (s) out[o.model.id] = s;
  }
  return out;
}
