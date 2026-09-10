import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";
import { isExcludedFromTemp } from "@/lib/shmu-stations";

/** Hranica SR + tesné okolie (~35 km) – rovnako ako na mape bleskov. */
const SK_BOUNDS = { minLat: 47.73, maxLat: 49.61, minLon: 16.83, maxLon: 22.57 };
const SK_MARGIN = 0.35;

export type DayRecords = {
  day: string;
  maxTemp: { name: string; value: number; time: string | null } | null;
  minTemp: { name: string; value: number; time: string | null } | null;
  maxGust: { name: string; value: number; time: string } | null;
  strikes: number;
};

/** Dátum dnešného dňa v slovenskom čase (YYYY-MM-DD). */
function skToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Rekordy dnešného dňa: najvyššia a najnižšia teplota, najsilnejší náraz vetra a počet bleskov. */
export const getDayRecords = createServerFn({ method: "GET" }).handler(
  async (): Promise<DayRecords> => {
    setResponseHeader("Cache-Control", "public, max-age=120, s-maxage=300");
    const day = skToday();
    return cached(`day-records:${day}`, 5 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      // Letný čas: odsadenie zisťujeme pre konkrétny deň, nie natvrdo.
      const summer = new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Bratislava",
        timeZoneName: "shortOffset",
      })
        .format(new Date(`${day}T12:00:00Z`))
        .includes("GMT+2");
      const dayStart = new Date(`${day}T00:00:00${summer ? "+02:00" : "+01:00"}`).toISOString();


      const [temps, gustRows, strikes] = await Promise.all([
        supabase
          .from("station_daily_extremes")
          .select("station_name, max_temp, max_time, min_temp, min_time")
          .eq("day", day)
          .limit(1000),
        // wind_gusts drží len silné nárazy (od 15 m/s), preto berieme reálne merania
        supabase
          .from("station_history")
          .select("station_name, gust, measured_at")
          .gte("measured_at", dayStart)
          .not("gust", "is", null)
          .order("gust", { ascending: false })
          .limit(1),
        // Počítame len výboje nad SR a tesne pri hranici (rovnaký filter ako mapa/grafika).
        supabase
          .from("lightning_strikes")
          .select("id", { count: "exact", head: true })
          .gte("struck_at", dayStart)
          .gte("lat", SK_BOUNDS.minLat - SK_MARGIN)
          .lte("lat", SK_BOUNDS.maxLat + SK_MARGIN)
          .gte("lon", SK_BOUNDS.minLon - SK_MARGIN)
          .lte("lon", SK_BOUNDS.maxLon + SK_MARGIN),
      ]);

      let maxTemp: DayRecords["maxTemp"] = null;
      let minTemp: DayRecords["minTemp"] = null;
      for (const r of temps.data ?? []) {
        const name = r.station_name as string;
        if (isExcludedFromTemp(name)) continue;
        const hi = r.max_temp === null ? null : Number(r.max_temp);
        const lo = r.min_temp === null ? null : Number(r.min_temp);
        if (hi !== null && (!maxTemp || hi > maxTemp.value)) {
          maxTemp = { name, value: hi, time: (r.max_time as string | null) ?? null };
        }
        if (lo !== null && (!minTemp || lo < minTemp.value)) {
          minTemp = { name, value: lo, time: (r.min_time as string | null) ?? null };
        }
      }

      // Denné extrémy sa dopočítavajú s odstupom, preto vždy doplníme aj
      // najnovšie namerané hodnoty z priebehu dňa.
      const [hiRows, loRows] = await Promise.all([
        supabase
          .from("station_history")
          .select("station_name, temp, measured_at")
          .gte("measured_at", dayStart)
          .not("temp", "is", null)
          .order("temp", { ascending: false })
          .limit(2000),
        supabase
          .from("station_history")
          .select("station_name, temp, measured_at")
          .gte("measured_at", dayStart)
          .not("temp", "is", null)
          .order("temp", { ascending: true })
          .limit(2000),
      ]);
      for (const r of hiRows.data ?? []) {
        const name = r.station_name as string;
        if (isExcludedFromTemp(name)) continue;
        const t = Number(r.temp);
        if (!maxTemp || t > maxTemp.value) {
          maxTemp = { name, value: t, time: r.measured_at as string };
        }
        break;
      }
      for (const r of loRows.data ?? []) {
        const name = r.station_name as string;
        if (isExcludedFromTemp(name)) continue;
        const t = Number(r.temp);
        if (!minTemp || t < minTemp.value) {
          minTemp = { name, value: t, time: r.measured_at as string };
        }
        break;
      }

      const g = gustRows.data?.[0];

      return {
        day,
        maxTemp,
        minTemp,
        maxGust: g
          ? {
              name: g.station_name as string,
              value: Number(g.gust),
              time: g.measured_at as string,
            }
          : null,
        strikes: strikes.count ?? 0,
      } satisfies DayRecords;
    });
  },
);
