import { TAWES_STATIONS, TAWES_BY_ID } from "@/lib/tawes-stations";
import type { StationReading } from "@/lib/station-types";

/**
 * Server-only čítanie 10-minútových meraní zo siete TAWES (GeoSphere Austria).
 * Celé Rakúsko sa načíta jedným dopytom, preto je záťaž minimálna.
 */
const BASE = "https://dataset.api.hub.geosphere.at/v1/station/current/tawes-v1-10min";

/** Merania staršie ako 3 hodiny už nepovažujeme za aktuálne. */
const MAX_AGE_MS = 3 * 60 * 60_000;

const PARAMS = ["TL", "FF", "FFX", "DD", "RF", "P", "RR"] as const;

type ParamBlock = { data?: (number | null)[] };
type Feature = {
  properties?: {
    station?: string;
    parameters?: Record<string, ParamBlock>;
  };
};

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Posledná neprázdna hodnota parametra spolu s časom merania. */
function latest(
  params: Record<string, ParamBlock> | undefined,
  key: string,
  times: string[],
): { value: number; at: string } | null {
  const data = params?.[key]?.data;
  if (!data) return null;
  for (let i = data.length - 1; i >= 0; i--) {
    const value = num(data[i]);
    if (value != null) return { value, at: times[i] ?? times[times.length - 1] ?? "" };
  }
  return null;
}

/** GeoSphere občas neodpovie; druhý pokus zväčša prejde hneď. */
async function fetchWithRetry(url: URL): Promise<Response> {
  const attempt = async () => {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`GeoSphere: HTTP ${res.status}`);
    return res;
  };
  try {
    return await attempt();
  } catch {
    await new Promise((r) => setTimeout(r, 1_000));
    return attempt();
  }
}

/** Aktuálne merania rakúskych staníc TAWES. */
export async function fetchTawesReadings(): Promise<StationReading[]> {
  const url = new URL(BASE);
  for (const p of PARAMS) url.searchParams.append("parameters", p);
  url.searchParams.set("station_ids", TAWES_STATIONS.map((s) => s.id).join(","));

  const res = await fetchWithRetry(url);
  const payload = (await res.json()) as { timestamps?: string[]; features?: Feature[] };
  const times = payload.timestamps ?? [];
  const out: StationReading[] = [];

  for (const feature of payload.features ?? []) {
    const id = feature.properties?.station;
    const station = id ? TAWES_BY_ID.get(id) : undefined;
    if (!station) continue;

    const params = feature.properties?.parameters;
    const t = latest(params, "TL", times);
    if (!t || t.value < -60 || t.value > 55) continue;

    const obs = new Date(t.at);
    if (!Number.isFinite(obs.getTime())) continue;
    if (Date.now() - obs.getTime() > MAX_AGE_MS) continue;

    out.push({
      id: station.id,
      name: station.name,
      temp: t.value,
      obsTime: obs.toISOString(),
      lat: station.lat,
      lon: station.lon,
      alt: station.elev,
      source: "GeoSphere",
      humidity: latest(params, "RF", times)?.value ?? null,
      wind: latest(params, "FF", times)?.value ?? null,
      gust: latest(params, "FFX", times)?.value ?? null,
      windDir: latest(params, "DD", times)?.value ?? null,
      pressure: latest(params, "P", times)?.value ?? null,
      rain: latest(params, "RR", times)?.value ?? null,
    });
  }

  return out;
}
