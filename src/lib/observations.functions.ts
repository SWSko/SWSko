import { createServerFn } from "@tanstack/react-start";

export type StationReading = {
  id: string;
  name: string;
  temp: number;
  obsTime: string;
};

const STATION_NAMES: Record<string, string> = {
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

/** Reálne namerané teploty zo slovenských meteostaníc (METAR observácie). */
export const getSkObservations = createServerFn({ method: "GET" }).handler(
  async (): Promise<StationReading[]> => {
    const ids = Object.keys(STATION_NAMES).join(",");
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
    }>;
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r) => typeof r.temp === "number" && r.icaoId)
      .map((r) => ({
        id: r.icaoId!,
        name: STATION_NAMES[r.icaoId!] ?? (r.name ?? r.icaoId!).split(",")[0]!,
        temp: r.temp as number,
        obsTime: r.reportTime ?? new Date().toISOString(),
      }));
  },
);
