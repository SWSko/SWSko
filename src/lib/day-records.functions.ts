import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";
import { isExcludedFromTemp } from "@/lib/shmu-stations";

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


      const [temps, gusts, strikes] = await Promise.all([
        supabase
          .from("station_daily_extremes")
          .select("station_name, max_temp, max_time, min_temp, min_time")
          .eq("day", day)
          .limit(1000),
        supabase
          .from("wind_gusts")
          .select("station_name, gust, measured_at")
          .gte("measured_at", dayStart)
          .order("gust", { ascending: false })
          .limit(1),
        supabase
          .from("lightning_strikes")
          .select("id", { count: "exact", head: true })
          .gte("struck_at", dayStart),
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

      // Kým sa denné extrémy nedopočítajú, siahneme priamo po nameraných hodnotách.
      let fallbackGust: DayRecords["maxGust"] = null;
      if (!maxTemp || !minTemp) {
        const { data: hist } = await supabase
          .from("station_history")
          .select("station_name, temp, gust, measured_at")
          .gte("measured_at", dayStart)
          .not("temp", "is", null)
          .limit(20000);
        for (const r of hist ?? []) {
          const name = r.station_name as string;
          const t = r.temp === null ? null : Number(r.temp);
          const gv = r.gust === null ? null : Number(r.gust);
          if (gv !== null && (!fallbackGust || gv > fallbackGust.value)) {
            fallbackGust = { name, value: gv, time: r.measured_at as string };
          }
          if (t === null || isExcludedFromTemp(name)) continue;
          if (!maxTemp || t > maxTemp.value) {
            maxTemp = { name, value: t, time: r.measured_at as string };
          }
          if (!minTemp || t < minTemp.value) {
            minTemp = { name, value: t, time: r.measured_at as string };
          }
        }
      }

      const g = gusts.data?.[0];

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
          : fallbackGust,

        strikes: strikes.count ?? 0,
      } satisfies DayRecords;
    });
  },
);
