import { SHMU_STATION_MAP } from "@/lib/shmu-stations";

/**
 * Server-only čítanie posledných 1-minútových meraní vetra zo SHMÚ open data.
 * Vracia najnovší náraz vetra pre každú stanicu.
 */
export type GustReading = {
  stationId: number;
  name: string;
  lat: number;
  lon: number;
  gust: number;
  measuredAt: string;
};

const SHMU_PATH = "/meteorology/climate/now/data";
const SHMU_HOSTS = ["https://opendata.shmu.sk", "http://opendata.shmu.sk"];

async function shmuFetch(path: string): Promise<Response | null> {
  for (const host of SHMU_HOSTS) {
    try {
      const res = await fetch(`${host}${SHMU_PATH}${path}`);
      if (res.ok) return res;
    } catch {
      /* skúsime ďalší protokol */
    }
  }
  return null;
}

function skDayFolder(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .replaceAll("-", "");
}

async function latestFile(folder: string): Promise<string | null> {
  const res = await shmuFetch(`/${folder}/`);
  if (!res) return null;
  const html = await res.text();
  const files = [...html.matchAll(/href="(aws1min[^"]+\.json)"/g)].map((m) => m[1]!);
  return files.length ? files[files.length - 1]! : null;
}

export async function fetchLatestGusts(): Promise<GustReading[]> {
  for (const offset of [0, -1]) {
    const folder = skDayFolder(offset);
    const file = await latestFile(folder);
    if (!file) continue;
    const res = await shmuFetch(`/${folder}/${file}`);
    if (!res) continue;
    const payload = (await res.json()) as {
      data?: Array<{ ind_kli?: number; minuta?: string; vie_max_rych?: number | null }>;
    };
    const latest = new Map<number, { minuta: string; gust: number }>();
    for (const r of payload.data ?? []) {
      if (typeof r.ind_kli !== "number" || typeof r.vie_max_rych !== "number" || !r.minuta)
        continue;
      if (!Number.isFinite(r.vie_max_rych)) continue;
      const prev = latest.get(r.ind_kli);
      if (!prev || prev.gust < r.vie_max_rych) {
        latest.set(r.ind_kli, { minuta: r.minuta, gust: r.vie_max_rych });
      }
    }
    const out: GustReading[] = [];
    for (const [ind, v] of latest) {
      const station = SHMU_STATION_MAP[ind];
      if (!station) continue;
      out.push({
        stationId: ind,
        name: station.name,
        lat: station.lat,
        lon: station.lon,
        gust: v.gust,
        // SHMÚ uvádza čas v SEČ (UTC+1) po celý rok
        measuredAt: new Date(`${v.minuta}+01:00`).toISOString(),
      });
    }
    if (out.length) return out;
  }
  return [];
}
