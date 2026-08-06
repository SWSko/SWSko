import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";
import { cached } from "@/lib/server-cache";

export type StationReading = {
  id: string;
  name: string;
  temp: number;
  obsTime: string;
  lat?: number;
  lon?: number;
  alt?: number;
  source: "SHMÚ" | "METAR";
};

const METAR_STATIONS: Record<string, string> = {
  LZIB: "Bratislava",
  LZKZ: "Košice",
  LZTT: "Poprad",
  LZPP: "Piešťany",
  LZZI: "Žilina",
  LZSL: "Sliač",
  LZNI: "Nitra",
  LZLU: "Lučenec",
  LZTB: "Boľkovce",
  LZPW: "Prievidza",
  LZMC: "Kuchyňa",
};

const SHMU_PATH = "/meteorology/climate/now/data";
// niektoré runtimy neakceptujú neúplný certifikačný reťazec SHMÚ – skúšame oba protokoly
const SHMU_HOSTS = [
  "https://opendata.shmu.sk",
  "http://opendata.shmu.sk",
];

async function shmuFetch(path: string): Promise<Response | null> {
  for (const host of SHMU_HOSTS) {
    try {
      const res = await fetch(`${host}${SHMU_PATH}${path}`);
      if (res.ok) return res;
    } catch {
      // skúsime ďalší protokol
    }
  }
  return null;
}

function skDayFolder(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts.replaceAll("-", "");
}

async function latestShmuFile(folder: string): Promise<string | null> {
  const res = await shmuFetch(`/${folder}/`);
  if (!res) return null;
  const html = await res.text();
  const files = [...html.matchAll(/href="(aws1min[^"]+\.json)"/g)].map((m) => m[1]!);
  return files.length ? files[files.length - 1]! : null;
}

async function shmuDayFiles(folder: string): Promise<string[]> {
  const res = await shmuFetch(`/${folder}/`);
  if (!res) return [];
  const html = await res.text();
  return [...html.matchAll(/href="(aws1min[^"]+\.json)"/g)].map((m) => m[1]!);
}

/** Oficiálne merania automatických staníc SHMÚ (open data, 1-min hodnoty, obnova 5 min). */
async function fetchShmu(): Promise<StationReading[]> {
  for (const offset of [0, -1]) {
    const folder = skDayFolder(offset);
    const file = await latestShmuFile(folder);
    if (!file) continue;
    const res = await shmuFetch(`/${folder}/${file}`);
    if (!res) continue;
    const payload = (await res.json()) as {
      data?: Array<{ ind_kli?: number; minuta?: string; t?: number | null }>;
    };
    const rows = payload.data ?? [];
    const latest = new Map<number, { minuta: string; t: number }>();
    for (const r of rows) {
      if (typeof r.ind_kli !== "number" || typeof r.t !== "number" || !r.minuta) continue;
      const prev = latest.get(r.ind_kli);
      if (!prev || prev.minuta < r.minuta) latest.set(r.ind_kli, { minuta: r.minuta, t: r.t });
    }
    const readings: StationReading[] = [];
    for (const [ind, v] of latest) {
      const station = SHMU_STATION_MAP[ind];
      if (!station) continue;
      readings.push({
        id: `shmu-${ind}`,
        name: station.name,
        temp: v.t,
        // SHMÚ uvádza čas v SEČ (UTC+1) po celý rok
        obsTime: `${v.minuta}+01:00`,
        lat: station.lat,
        lon: station.lon,
        source: "SHMÚ",
      });
    }
    if (readings.length) return readings;
  }
  return [];
}

async function fetchMetar(): Promise<StationReading[]> {
  const ids = Object.keys(METAR_STATIONS).join(",");
  const res = await fetch(
    `https://aviationweather.gov/api/data/metar?ids=${ids}&format=json`,
    { headers: { accept: "application/json" } },
  );
  if (!res.ok) return [];
  const rows = (await res.json()) as Array<{
    icaoId?: string;
    temp?: number | null;
    name?: string;
    reportTime?: string;
    lat?: number;
    lon?: number;
    elev?: number;
  }>;
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => typeof r.temp === "number" && r.icaoId)
    .map((r) => ({
      id: r.icaoId!,
      name: METAR_STATIONS[r.icaoId!] ?? (r.name ?? r.icaoId!).split(",")[0]!,
      temp: r.temp as number,
      obsTime: r.reportTime ?? new Date().toISOString(),
      lat: r.lat,
      lon: r.lon,
      alt: r.elev,
      source: "METAR" as const,
    }));
}

/** Reálne namerané teploty — primárne SHMÚ open data, záložne letiskové METAR. */
export const getSkObservations = createServerFn({ method: "GET" }).handler(
  async (): Promise<StationReading[]> => {
    setResponseHeader("Cache-Control", "public, max-age=60, s-maxage=300");
    return cached("sk-observations", 5 * 60_000, async () => {
      try {
        const shmu = await fetchShmu();
        if (shmu.length) return shmu;
      } catch {
        // pokračujeme záložným zdrojom
      }
      try {
        return await fetchMetar();
      } catch {
        return [];
      }
    });
  },
);

export type DailyExtreme = { name: string; temp: number; time: string };
export type DailyExtremes = { max: DailyExtreme | null; min: DailyExtreme | null };

/**
 * Denné maximum a minimum teploty zo všetkých staníc SHMÚ za aktuálny deň.
 * Súbory sa prekrývajú (~27 min obsahu každých 5 min), preto stačí každý 5.
 */
async function computeDailyExtremes(folder: string): Promise<DailyExtremes> {
    const all = await shmuDayFiles(folder);
    if (!all.length) return { max: null, min: null };
    const picked = all.filter((_, i) => i % 5 === 0);
    if (all.length && !picked.includes(all[all.length - 1]!)) picked.push(all[all.length - 1]!);

    let max: DailyExtreme | null = null;
    let min: DailyExtreme | null = null;

    const batchSize = 8;
    for (let i = 0; i < picked.length; i += batchSize) {
      const batch = picked.slice(i, i + batchSize);
      const payloads = await Promise.all(
        batch.map(async (file) => {
          const res = await shmuFetch(`/${folder}/${file}`);
          if (!res) return null;
          try {
            return (await res.json()) as {
              data?: Array<{ ind_kli?: number; minuta?: string; t?: number | null }>;
            };
          } catch {
            return null;
          }
        }),
      );
      for (const payload of payloads) {
        for (const r of payload?.data ?? []) {
          if (typeof r.ind_kli !== "number" || typeof r.t !== "number" || !r.minuta) continue;
          const station = SHMU_STATION_MAP[r.ind_kli];
          if (!station) continue;
          const entry: DailyExtreme = {
            name: station.name,
            temp: r.t,
            time: `${r.minuta}+01:00`,
          };
          if (!max || entry.temp > max.temp) max = entry;
          if (!min || entry.temp < min.temp) min = entry;
        }
      }
    }

    return { max, min };
}

export const getSkDailyExtremes = createServerFn({ method: "GET" }).handler(
  async (): Promise<DailyExtremes> => {
    setResponseHeader("Cache-Control", "public, max-age=300, s-maxage=900");
    const folder = skDayFolder(0);
    return cached(`sk-daily-extremes:${folder}`, 15 * 60_000, () =>
      computeDailyExtremes(folder),
    );
  },
);
