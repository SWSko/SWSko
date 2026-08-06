import { createServerFn } from "@tanstack/react-start";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";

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

const SHMU_BASE = "https://opendata.shmu.sk/meteorology/climate/now/data";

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
  const res = await fetch(`${SHMU_BASE}/${folder}/`);
  if (!res.ok) return null;
  const html = await res.text();
  const files = [...html.matchAll(/href="(aws1min[^"]+\.json)"/g)].map((m) => m[1]!);
  return files.length ? files[files.length - 1]! : null;
}

/** Oficiálne merania automatických staníc SHMÚ (open data, 1-min hodnoty, obnova 5 min). */
async function fetchShmu(): Promise<StationReading[]> {
  for (const offset of [0, -1]) {
    const folder = skDayFolder(offset);
    const file = await latestShmuFile(folder);
    if (!file) continue;
    const res = await fetch(`${SHMU_BASE}/${folder}/${file}`);
    if (!res.ok) continue;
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
        // hodnoty sú v stredoeurópskom letnom/zimnom čase servera SHMÚ
        obsTime: `${v.minuta}+02:00`,
        lat: station.lat,
        lon: station.lon,
        alt: station.alt,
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
  },
);
