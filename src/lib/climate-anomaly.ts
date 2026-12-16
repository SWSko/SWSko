/**
 * Odchýlka teploty a zrážok od klimatického normálu 1991–2020.
 * Súčasnosť aj normál pochádzajú z tej istej reanalýzy (ERA5 cez Open-Meteo),
 * aby sa neporovnávali dva rôzne zdroje; merania staníc SHMÚ sú len doplnok.
 */
export type ClimateRegion = "zapad" | "stred" | "vychod" | "hory";

export const REGION_LABEL: Record<ClimateRegion, string> = {
  zapad: "Západ",
  stred: "Stred",
  vychod: "Východ",
  hory: "Vyššie polohy",
};
export const REGION_ORDER: ClimateRegion[] = ["zapad", "stred", "vychod", "hory"];

export type ClimateStation = {
  id: number;
  name: string;
  lat: number;
  lon: number;
  region: ClimateRegion;
};

/** Referenčné stanice – rovnaký zoznam ako v public/data/sk-climate-normals.json. */
export const CLIMATE_STATIONS: ClimateStation[] = [
  { id: 11816, name: "Bratislava - Letisko", lat: 48.1703, lon: 17.2075, region: "zapad" },
  { id: 11826, name: "Piešťany", lat: 48.6131, lon: 17.8317, region: "zapad" },
  { id: 11858, name: "Hurbanovo", lat: 47.8725, lon: 18.1931, region: "zapad" },
  { id: 11855, name: "Nitra", lat: 48.2803, lon: 18.1339, region: "zapad" },
  { id: 11803, name: "Trenčín", lat: 48.8664, lon: 17.9994, region: "zapad" },
  { id: 11805, name: "Senica", lat: 48.6891, lon: 17.4031, region: "zapad" },
  { id: 11865, name: "Žilina", lat: 49.2114, lon: 18.7711, region: "stred" },
  { id: 11867, name: "Prievidza", lat: 48.7676, lon: 18.593, region: "stred" },
  { id: 11927, name: "Boľkovce", lat: 48.3394, lon: 19.7339, region: "stred" },
  { id: 11874, name: "Liptovský Hrádok", lat: 49.0403, lon: 19.7173, region: "stred" },
  { id: 11942, name: "Rimavská Sobota", lat: 48.3736, lon: 20.0086, region: "stred" },
  { id: 11934, name: "Poprad", lat: 49.0681, lon: 20.2494, region: "vychod" },
  { id: 11968, name: "Košice", lat: 48.6708, lon: 21.2387, region: "vychod" },
  { id: 11982, name: "Michalovce", lat: 48.7322, lon: 21.8861, region: "vychod" },
  { id: 11993, name: "Kamenica nad Cirochou", lat: 48.9347, lon: 21.9944, region: "vychod" },
  { id: 11962, name: "Bardejov", lat: 49.285, lon: 21.2709, region: "vychod" },
  { id: 11978, name: "Trebišov", lat: 48.6631, lon: 21.7219, region: "vychod" },
  { id: 11938, name: "Telgárt", lat: 48.8484, lon: 20.1877, region: "hory" },
  { id: 11894, name: "Donovaly", lat: 48.8751, lon: 19.2235, region: "hory" },
  { id: 11935, name: "Tatranská Lomnica", lat: 49.1664, lon: 20.2853, region: "hory" },
  { id: 11868, name: "Oravská Lesná", lat: 49.3679, lon: 19.1825, region: "hory" },
  { id: 11910, name: "Lom nad Rimavicou", lat: 48.6439, lon: 19.6492, region: "hory" },
  { id: 11879, name: "Kremnické Bane", lat: 48.7348, lon: 18.9081, region: "hory" },
];

/** Denný normál stanice: 366 hodnôt, index = deň priestupného roka (1. 1. = 0). */
export type NormalStation = ClimateStation & { tx: number[]; tn: number[]; p: number[] };
export type ClimateNormals = { period: string; stations: NormalStation[] };

export type RecentStation = {
  id: number;
  /** reanalýza: denné maximum, minimum a úhrn */
  tx: (number | null)[];
  tn: (number | null)[];
  p: (number | null)[];
  /** namerané na stanici SHMÚ */
  obsTx: (number | null)[];
  obsTn: (number | null)[];
};
export type ClimateRecent = { days: string[]; stations: RecentStation[]; fetchedAt: string };

export type ClimatePeriod = "7d" | "30d" | "month";
export const PERIOD_LABEL: Record<ClimatePeriod, string> = {
  "7d": "7 dní",
  "30d": "30 dní",
  month: "Mesiac",
};

const MONTH_START = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];

/** Index dňa v priestupnom kalendári (0–365) z dátumu RRRR-MM-DD. */
export function dayIndex(iso: string): number {
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  return (MONTH_START[month - 1] ?? 0) + day - 1;
}

/** Dni zvoleného obdobia; `days` sú ukončené dni vzostupne, posledný je včerajšok. */
export function periodDays(days: string[], period: ClimatePeriod): string[] {
  if (period === "7d") return days.slice(-7);
  if (period === "30d") return days.slice(-30);
  const last = days[days.length - 1];
  return last ? days.filter((d) => d.slice(0, 7) === last.slice(0, 7)) : [];
}

export type StationAnomaly = {
  id: number;
  name: string;
  region: ClimateRegion;
  /** odchýlka priemernej teploty v °C; null pri nedostatku údajov */
  temp: number | null;
  /** úhrn zrážok a normál v mm; null pri neúplných údajoch */
  precip: number | null;
  precipNormal: number;
  precipPct: number | null;
  obsMax: number | null;
  obsMin: number | null;
};

const mean = (list: number[]) =>
  list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;

/** Odchýlka jednej stanice za vybrané dni. Chýbajúci deň sa nikdy nepočíta ako nula. */
export function stationAnomaly(
  normal: NormalStation,
  recent: RecentStation,
  allDays: string[],
  selected: string[],
): StationAnomaly {
  const diffs: number[] = [];
  const obsMax: number[] = [];
  const obsMin: number[] = [];
  let precip = 0;
  let precipDays = 0;
  let precipNormal = 0;
  for (const day of selected) {
    const i = allDays.indexOf(day);
    const k = dayIndex(day);
    precipNormal += normal.p[k] ?? 0;
    if (i < 0) continue;
    const tx = recent.tx[i];
    const tn = recent.tn[i];
    const nx = normal.tx[k];
    const nn = normal.tn[k];
    if (tx != null && tn != null && nx != null && nn != null)
      diffs.push((tx + tn) / 2 - (nx + nn) / 2);
    const p = recent.p[i];
    if (p != null) {
      precip += p;
      precipDays += 1;
    }
    const ox = recent.obsTx[i];
    const on = recent.obsTn[i];
    if (ox != null) obsMax.push(ox);
    if (on != null) obsMin.push(on);
  }
  const enough = selected.length > 0 && diffs.length >= Math.ceil(selected.length * 0.8);
  const complete = selected.length > 0 && precipDays === selected.length;
  return {
    id: normal.id,
    name: normal.name,
    region: normal.region,
    temp: enough ? mean(diffs) : null,
    precip: complete ? precip : null,
    precipNormal,
    precipPct: complete && precipNormal > 0 ? (precip / precipNormal) * 100 : null,
    obsMax: mean(obsMax),
    obsMin: mean(obsMin),
  };
}

export type RegionAnomaly = {
  stations: number;
  temp: number | null;
  precip: number | null;
  precipNormal: number | null;
  precipPct: number | null;
  obsMax: number | null;
  obsMin: number | null;
};

/** Priemer staníc oblasti; zrážky ako podiel priemerného úhrnu a priemerného normálu. */
export function summarize(list: StationAnomaly[]): RegionAnomaly {
  const wet = list.filter((s) => s.precip != null);
  const precip = mean(wet.map((s) => s.precip as number));
  const precipNormal = mean(wet.map((s) => s.precipNormal));
  const nums = (pick: (s: StationAnomaly) => number | null) =>
    list.map(pick).filter((v): v is number => v != null);
  return {
    stations: list.length,
    temp: mean(nums((s) => s.temp)),
    precip,
    precipNormal,
    precipPct: precip != null && precipNormal ? (precip / precipNormal) * 100 : null,
    obsMax: mean(nums((s) => s.obsMax)),
    obsMin: mean(nums((s) => s.obsMin)),
  };
}

export function computeAnomalies(
  normals: ClimateNormals,
  recent: ClimateRecent,
  period: ClimatePeriod,
) {
  const selected = periodDays(recent.days, period);
  const byId = new Map(recent.stations.map((s) => [s.id, s]));
  const stations = normals.stations.flatMap((n) => {
    const r = byId.get(n.id);
    return r ? [stationAnomaly(n, r, recent.days, selected)] : [];
  });
  return {
    from: selected[0] ?? null,
    to: selected[selected.length - 1] ?? null,
    days: selected.length,
    stations,
    slovakia: summarize(stations),
    regions: REGION_ORDER.map((region) => ({
      region,
      ...summarize(stations.filter((s) => s.region === region)),
    })),
  };
}

export type AnomalyClass = { label: string; color: string };

export function tempClass(a: number): AnomalyClass {
  if (a <= -3) return { label: "Silne podnormálne", color: "#3B82F6" };
  if (a <= -1) return { label: "Podnormálne", color: "#7DD3FC" };
  if (a < 1) return { label: "V norme", color: "#A3A3A3" };
  if (a < 3) return { label: "Nadnormálne", color: "#FB923C" };
  return { label: "Silne nadnormálne", color: "#EF4444" };
}

export function precipClass(pct: number): AnomalyClass {
  if (pct < 50) return { label: "Veľmi sucho", color: "#B45309" };
  if (pct < 80) return { label: "Podnormálne", color: "#F59E0B" };
  if (pct <= 120) return { label: "V norme", color: "#A3A3A3" };
  if (pct <= 200) return { label: "Nadnormálne", color: "#38BDF8" };
  return { label: "Veľmi vlhko", color: "#2563EB" };
}
