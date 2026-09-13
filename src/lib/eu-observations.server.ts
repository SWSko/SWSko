import { EU_POINTS } from "./eu-stations";

export type EuObservation = {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  /** teplota [°C] */
  temp: number | null;
  /** náraz vetra [m/s] */
  gust: number | null;
  time: string | null;
};

type Cached = { at: number; rows: EuObservation[] };
let cache: Cached | null = null;
const TTL_MS = 30 * 60_000;
const BATCH = 100;

type OmCurrent = {
  latitude?: number;
  longitude?: number;
  current?: { time?: string; temperature_2m?: number; wind_gusts_10m?: number };
};

async function fetchBatch(points: typeof EU_POINTS): Promise<EuObservation[]> {
  const lat = points.map((p) => p.lat.toFixed(3)).join(",");
  const lon = points.map((p) => p.lon.toFixed(3)).join(",");
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,wind_gusts_10m&wind_speed_unit=ms&timeformat=iso8601&timezone=UTC`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`open-meteo ${res.status}`);
  const json = (await res.json()) as OmCurrent | OmCurrent[];
  const list = Array.isArray(json) ? json : [json];
  return points.map((p, i) => {
    const c = list[i]?.current;
    return {
      id: `${p.c}-${p.lat.toFixed(2)}-${p.lon.toFixed(2)}`,
      name: p.n,
      country: p.c,
      lat: p.lat,
      lon: p.lon,
      temp: typeof c?.temperature_2m === "number" ? c.temperature_2m : null,
      gust: typeof c?.wind_gusts_10m === "number" ? c.wind_gusts_10m : null,
      time: c?.time ? `${c.time}Z` : null,
    };
  });
}

/** Aktuálne teploty a nárazy vetra pre európske mestá (Open-Meteo), cache 30 minút. */
export async function fetchEuObservations(): Promise<EuObservation[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;
  const batches: (typeof EU_POINTS)[] = [];
  for (let i = 0; i < EU_POINTS.length; i += BATCH) batches.push(EU_POINTS.slice(i, i + BATCH));
  const results = await Promise.all(
    batches.map((b) => fetchBatch(b).catch(() => [] as EuObservation[])),
  );
  const rows = results.flat().filter((r) => r.temp != null || r.gust != null);
  if (!rows.length) return cache?.rows ?? [];
  cache = { at: Date.now(), rows };
  return rows;
}
