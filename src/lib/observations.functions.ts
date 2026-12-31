import { allRows } from "@/lib/all-rows";
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";

export type { StationReading } from "@/lib/station-types";
import type { StationReading } from "@/lib/station-types";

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

async function fetchMetar(): Promise<StationReading[]> {
  const ids = Object.keys(METAR_STATIONS).join(",");
  const res = await fetch(`https://aviationweather.gov/api/data/metar?ids=${ids}&format=json`, {
    headers: { accept: "application/json" },
  });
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
    const { value, degraded } = await loadSkObservations();
    // náhradné údaje sa nesmú uložiť v prehliadači ani CDN, inak by „výpadok“ pretrval minúty
    setResponseHeader("Cache-Control", degraded ? "no-store" : "public, max-age=60, s-maxage=300");
    return value;
  },
);

/** Posledné dobré merania tejto inštancie; čas merania v nich ostáva pravdivý. */
let lastShmu: { at: number; value: StationReading[] } | null = null;

async function loadSkObservations(): Promise<{ value: StationReading[]; degraded: boolean }> {
  try {
    const value = await cached("sk-observations", 5 * 60_000, async () => {
      const { fetchShmuReadings } = await import("@/lib/shmu-current.server");
      for (let attempt = 0; attempt < 2; attempt++) {
        const shmu = await fetchShmuReadings().catch(() => []);
        if (shmu.length) return shmu;
      }
      throw new Error("SHMÚ bez meraní"); // chyba sa do cache neuloží
    });
    lastShmu = { at: Date.now(), value };
    return { value, degraded: false };
  } catch {
    if (lastShmu && Date.now() - lastShmu.at < 30 * 60_000)
      return { value: lastShmu.value, degraded: true };
    const value = await cached("sk-observations-metar", 60_000, fetchMetar).catch(() => []);
    return { value, degraded: true };
  }
}

export type DailyExtreme = { name: string; temp: number; time: string };
export type DailyExtremes = { max: DailyExtreme | null; min: DailyExtreme | null };

export type StationDayExtreme = {
  stationId: number;
  name: string;
  lat: number | null;
  lon: number | null;
  maxTemp: number | null;
  maxTime: string | null;
  minTemp: number | null;
  minTime: string | null;
};

/** Zoznam dní, pre ktoré máme prepočítané extrémy staníc (najnovšie prvé). */
export const listStationExtremeDays = createServerFn({ method: "GET" }).handler(
  async (): Promise<string[]> => {
    setResponseHeader("Cache-Control", "public, max-age=300, s-maxage=900");
    return cached("station-extreme-days", 5 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      // stačia tri stanice, ktoré merajú každý deň (celá tabuľka má za rok desiatky tisíc riadkov)
      const data = await allRows((from, to) =>
        supabase
          .from("station_daily_extremes")
          .select("day")
          .in("station_id", [11816, 11934, 11968])
          .order("day", { ascending: false })
          .order("station_id")
          .range(from, to),
      );
      return [...new Set(data.map((r) => r.day as string))];
    });
  },
);

/** Denné maximum a minimum teploty pre všetky stanice v konkrétny deň. */
export const getStationDayExtremes = createServerFn({ method: "GET" })
  .validator((input: { day: string }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input?.day ?? "")) throw new Error("Neplatný dátum.");
    return { day: input.day };
  })
  .handler(async ({ data }): Promise<StationDayExtreme[]> => {
    setResponseHeader("Cache-Control", "public, max-age=300, s-maxage=900");
    return cached(`station-day-extremes:${data.day}`, 10 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      const { data: rows } = await supabase
        .from("station_daily_extremes")
        .select("station_id, station_name, lat, lon, max_temp, max_time, min_temp, min_time")
        .eq("day", data.day);
      return (rows ?? []).map((r) => ({
        stationId: r.station_id as number,
        name: r.station_name as string,
        lat: r.lat == null ? null : Number(r.lat),
        lon: r.lon == null ? null : Number(r.lon),
        maxTemp: r.max_temp == null ? null : Number(r.max_temp),
        maxTime: r.max_time,
        minTemp: r.min_temp == null ? null : Number(r.min_temp),
        minTime: r.min_time,
      }));
    });
  });

export type DailyExtremeRow = {
  day: string;
  max_temp: number | null;
  max_name: string | null;
  max_time: string | null;
  min_temp: number | null;
  min_name: string | null;
  min_time: string | null;
};

/** História denných teplotných extrémov (najnovšie dni ako prvé). */
export const listDailyExtremesHistory = createServerFn({ method: "GET" }).handler(
  async (): Promise<DailyExtremeRow[]> => {
    setResponseHeader("Cache-Control", "public, max-age=300, s-maxage=900");
    return cached("sk-daily-extremes-history", 5 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      const { data } = await supabase
        .from("daily_temp_extremes")
        .select("day, max_temp, max_name, max_time, min_temp, min_name, min_time")
        .order("day", { ascending: false })
        .limit(400);
      return (data ?? []).map((r) => ({
        day: r.day as string,
        max_temp: r.max_temp == null ? null : Number(r.max_temp),
        max_name: r.max_name,
        max_time: r.max_time,
        min_temp: r.min_temp == null ? null : Number(r.min_temp),
        min_name: r.min_name,
        min_time: r.min_time,
      }));
    });
  },
);

/**
 * Denné maximum a minimum teploty. Hodnoty priebežne dopočítava a ukladá
 * úloha na pozadí (/api/public/hooks/temp-extremes-poll), tu ich už len čítame.
 */
export const getSkDailyExtremes = createServerFn({ method: "GET" }).handler(
  async (): Promise<DailyExtremes> => {
    setResponseHeader("Cache-Control", "public, max-age=120, s-maxage=300");
    const day = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Bratislava",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    return cached(`sk-daily-extremes:${day}`, 2 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      const { data } = await supabase
        .from("daily_temp_extremes")
        .select("max_temp, max_name, max_time, min_temp, min_name, min_time")
        .eq("day", day)
        .maybeSingle();
      if (!data) return { max: null, min: null };
      return {
        max:
          data.max_temp != null && data.max_name && data.max_time
            ? { name: data.max_name, temp: Number(data.max_temp), time: data.max_time }
            : null,
        min:
          data.min_temp != null && data.min_name && data.min_time
            ? { name: data.min_name, temp: Number(data.min_temp), time: data.min_time }
            : null,
      };
    });
  },
);
