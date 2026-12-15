/** Zemetrasenia v strednej Európe z katalógu EMSC (seismicportal.eu, FDSN, CORS povolený). */
import type { Feature, FeatureCollection } from "geojson";
import type { CountryCode } from "@/lib/countries";
import { featureContains, isNearFeatures } from "@/lib/geo-utils";

export type Quake = {
  id: string;
  /** čas vzniku (ms) */
  time: number;
  lat: number;
  lon: number;
  /** hĺbka ohniska v km */
  depth: number;
  mag: number;
  magType: string;
  /** oblasť podľa EMSC (anglicky, veľkými písmenami) */
  region: string;
  /** EMSC eviduje, že ho ľudia pocítili */
  felt: boolean;
};

/** ke = zemetrasenie, fe = pocítené, se = pravdepodobné, ue = neurčený typ (prakticky
 * vždy slabé zemetrasenie). Odstrely v lomoch a baniach (km, sm, kx, qb …) vynecháme. */
const QUAKE_TYPES = new Set(["ke", "fe", "se", "ue"]);

/** Výrez strednej Európy (SR, CZ, AT, PL, HU s okolím) */
export const QUAKE_BBOX = { minLat: 45.6, maxLat: 55.0, minLon: 9.3, maxLon: 24.3 };
/** Otrasy do tejto vzdialenosti za hranicou ešte ukážeme (u nás sa cítia). */
export const QUAKE_NEAR_KM = 30;

export const QUAKE_PERIODS = [
  { days: 7, label: "7 dní" },
  { days: 30, label: "30 dní" },
  { days: 365, label: "rok" },
] as const;
export const QUAKE_MIN_MAGS = [0, 2, 3, 4] as const;

/** Krajiny prehľadu (názvy vo vrstve eu-countries.geojson). */
export const QUAKE_COUNTRIES: Record<CountryCode, { geoName: string; label: string }> = {
  SK: { geoName: "Slovakia", label: "Slovensko" },
  CZ: { geoName: "Czechia", label: "Česko" },
  AT: { geoName: "Austria", label: "Rakúsko" },
  PL: { geoName: "Poland", label: "Poľsko" },
  HU: { geoName: "Hungary", label: "Maďarsko" },
};

type EmscFeature = {
  id?: string;
  properties?: {
    unid?: string;
    time?: string;
    lat?: number;
    lon?: number;
    depth?: number;
    mag?: number;
    magtype?: string;
    flynn_region?: string;
    evtype?: string;
  };
};

/** Odpoveď EMSC → zoznam otrasov (najnovšie prvé); len zemetrasenia s magnitúdou. */
export function parseEmsc(json: { features?: EmscFeature[] }): Quake[] {
  const out: Quake[] = [];
  for (const f of json.features ?? []) {
    const p = f.properties;
    if (!p || p.mag == null || p.lat == null || p.lon == null || !p.time) continue;
    if (p.evtype && !QUAKE_TYPES.has(p.evtype)) continue;
    const time = Date.parse(p.time);
    if (!Number.isFinite(time)) continue;
    out.push({
      id: p.unid ?? f.id ?? `${p.time}-${p.lat}-${p.lon}`,
      time,
      lat: p.lat,
      lon: p.lon,
      // EMSC uvádza hĺbku niekedy záporne (nad hladinou mora = 0)
      depth: Math.abs(p.depth ?? 0),
      mag: p.mag,
      magType: (p.magtype ?? "").toUpperCase(),
      region: p.flynn_region ?? "",
      felt: p.evtype === "fe",
    });
  }
  return out.sort((a, b) => b.time - a.time);
}

export function emscUrl(days: number, minMag: number, now = Date.now()): string {
  const start = new Date(now - days * 86_400_000).toISOString().slice(0, 19);
  const b = QUAKE_BBOX;
  const q = new URLSearchParams({
    format: "json",
    minlat: String(b.minLat),
    maxlat: String(b.maxLat),
    minlon: String(b.minLon),
    maxlon: String(b.maxLon),
    starttime: start,
    orderby: "time",
    limit: "5000",
  });
  if (minMag > 0) q.set("minmag", String(minMag));
  return `https://www.seismicportal.eu/fdsnws/event/1/query?${q}`;
}

/** Otrasy za posledných `days` dní (bez filtra krajín). */
export async function fetchQuakes(days: number, minMag = 0): Promise<Quake[]> {
  const res = await fetch(emscUrl(days, minMag), { signal: AbortSignal.timeout(15_000) });
  // 204 = žiadny otras v zadanom období
  if (res.status === 204) return [];
  if (!res.ok) throw new Error(`Katalóg zemetrasení neodpovedá (HTTP ${res.status}).`);
  return parseEmsc((await res.json()) as { features?: EmscFeature[] });
}

/** Hranice piatich krajín z vrstvy eu-countries.geojson. */
export function quakeCountryFeatures(
  geo: FeatureCollection,
): Array<{ code: CountryCode; f: Feature }> {
  const out: Array<{ code: CountryCode; f: Feature }> = [];
  for (const [code, c] of Object.entries(QUAKE_COUNTRIES) as Array<
    [CountryCode, (typeof QUAKE_COUNTRIES)[CountryCode]]
  >) {
    const f = geo.features.find(
      (x) => (x.properties as { name?: string } | null)?.name === c.geoName,
    );
    if (f) out.push({ code, f });
  }
  return out;
}

export type PlacedQuake = Quake & {
  /** krajina epicentra (null = tesne za hranicou) */
  country: CountryCode | null;
  /** najbližšia krajina prehľadu (pri otrasoch za hranicou) */
  near: CountryCode | null;
};

/** Ponechá otrasy v piatich krajinách alebo do QUAKE_NEAR_KM za ich hranicou. */
export function placeQuakes(
  quakes: Quake[],
  countries: Array<{ code: CountryCode; f: Feature }>,
): PlacedQuake[] {
  const out: PlacedQuake[] = [];
  for (const q of quakes) {
    const inside = countries.find((c) => featureContains(c.f, q.lon, q.lat));
    if (inside) {
      out.push({ ...q, country: inside.code, near: inside.code });
      continue;
    }
    const near = countries.find((c) => isNearFeatures([c.f], q.lat, q.lon, QUAKE_NEAR_KM));
    if (near) out.push({ ...q, country: null, near: near.code });
  }
  return out;
}

export type Obec = { n: string; o: string; lat: number; lon: number };

/** Vzdialenosť dvoch bodov v km (haversine). */
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const DIRS = ["S", "SV", "V", "JV", "J", "JZ", "Z", "SZ"];
/** Smer od bodu A k bodu B (S, SV, …). */
export function direction(aLat: number, aLon: number, bLat: number, bLon: number): string {
  const y = bLat - aLat;
  const x = (bLon - aLon) * Math.cos((aLat * Math.PI) / 180);
  const deg = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
  return DIRS[Math.round(deg / 45) % 8]!;
}

/** „5 km JV od obce Svidník (okres Svidník)“ – najbližšia obec SR. */
export function nearestObecLabel(q: { lat: number; lon: number }, obce: Obec[]): string | null {
  let best: Obec | null = null;
  let bestD = Infinity;
  for (const o of obce) {
    const d = distanceKm(q.lat, q.lon, o.lat, o.lon);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  if (!best) return null;
  if (bestD < 1.5) return `${best.n} (okres ${best.o})`;
  return `${Math.round(bestD)} km ${direction(best.lat, best.lon, q.lat, q.lon)} od obce ${best.n} (okres ${best.o})`;
}

/** Popis miesta: obec v SR, inak krajina, pri otrasoch za hranicou „pri hranici …“. */
export function quakePlace(q: PlacedQuake, obce: Obec[] | null): string {
  if (q.country === "SK" && obce?.length) return nearestObecLabel(q, obce) ?? "Slovensko";
  if (q.country) return QUAKE_COUNTRIES[q.country].label;
  if (q.near === "SK" && obce?.length) {
    const obec = nearestObecLabel(q, obce);
    if (obec) return `za hranicou, ${obec}`;
  }
  const near = q.near ? QUAKE_COUNTRIES[q.near].label : "";
  return near ? `pri hranici – ${near}` : regionLabel(q.region);
}

/** EMSC „NORTHERN ITALY“ → „Northern Italy“ */
export function regionLabel(region: string): string {
  return region.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Farba podľa magnitúdy (rovnaká na mape aj v obrázku). */
export function quakeColor(mag: number): string {
  if (mag >= 5) return "#dc2626";
  if (mag >= 4) return "#f97316";
  if (mag >= 3) return "#facc15";
  if (mag >= 2) return "#a3e635";
  return "#38bdf8";
}

/** Polomer krúžku v px podľa magnitúdy (pre mapu; obrázok násobí). */
export function quakeRadius(mag: number): number {
  return Math.max(4, Math.min(26, 3 + Math.max(0, mag) ** 1.6 * 1.6));
}

export const QUAKE_LEGEND = [
  { label: "< 2", color: quakeColor(1) },
  { label: "2–3", color: quakeColor(2) },
  { label: "3–4", color: quakeColor(3) },
  { label: "4–5", color: quakeColor(4) },
  { label: "5+", color: quakeColor(5) },
];

export function fmtMag(m: number): string {
  return m.toFixed(1).replace(".", ",");
}
