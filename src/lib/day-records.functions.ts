import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { edgeCached } from "@/lib/server-cache";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";
import { isExcludedFromTemp } from "@/lib/shmu-stations";
import { DISTRICT_CENTERS } from "@/lib/district-centers";
import { gustRecords, strongestGust, type GustRecords } from "@/lib/day-records";

/** Hranica SR + tesné okolie (~35 km) – rovnako ako na mape bleskov. */
/** Blesky počítame len v slovenských okresoch (rovnako ako Blesková bilancia). */
const SK_OKRESY = DISTRICT_CENTERS.map((d) => d.name);

/** Vyššia hodnota [m/s] je chyba senzora – rovnaká hranica ako v dennom zázname staníc. */
const MAX_GUST_MS = 90;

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

/** Polnoc slovenského dňa. Letný čas: odsadenie zisťujeme pre konkrétny deň, nie natvrdo. */
function skDayStart(day: string): string {
  const summer = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Bratislava",
    timeZoneName: "shortOffset",
  })
    .format(new Date(`${day}T12:00:00Z`))
    .includes("GMT+2");
  return new Date(`${day}T00:00:00${summer ? "+02:00" : "+01:00"}`).toISOString();
}

/** Rekordy dnešného dňa: najvyššia a najnižšia teplota, najsilnejší náraz vetra a počet bleskov. */
export const getDayRecords = createServerFn({ method: "GET" }).handler(
  async (): Promise<DayRecords> => {
    setResponseHeader("Cache-Control", "public, max-age=120, s-maxage=300");
    const day = skToday();
    return edgeCached(`day-records:${day}`, 5 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      const dayStart = skDayStart(day);

      const [temps, gustRows, minuteGusts, gustLog, strikes] = await Promise.all([
        supabase
          .from("station_daily_extremes")
          .select("station_name, max_temp, max_time, min_temp, min_time")
          .eq("day", day)
          .limit(1000),
        // Snímky staníc sú len po 10 minútach a krátka špička im unikne. Minútové nárazy
        // (wind_gusts, od 15 m/s) majú len 6 hodín, celý deň drží station_daily_log.
        supabase
          .from("station_history")
          .select("station_name, gust, measured_at")
          .gte("measured_at", dayStart)
          .not("gust", "is", null)
          .lte("gust", MAX_GUST_MS)
          .order("gust", { ascending: false })
          .limit(1),
        supabase
          .from("wind_gusts")
          .select("station_name, gust, measured_at")
          .gte("measured_at", dayStart)
          .lte("gust", MAX_GUST_MS)
          .order("gust", { ascending: false })
          .limit(1),
        supabase
          .from("station_daily_log")
          .select("station_name, gust:max_gust, measured_at:max_gust_at")
          .eq("country", "SK")
          .eq("day", day)
          .not("max_gust", "is", null)
          .not("max_gust_at", "is", null)
          .lte("max_gust", MAX_GUST_MS)
          .order("max_gust", { ascending: false })
          .limit(1),
        // Len výboje v slovenských okresoch – obdĺžnik okolo SR zachytával aj Poľsko či Maďarsko.
        supabase
          .from("lightning_strikes")
          .select("id", { count: "exact", head: true })
          .gte("struck_at", dayStart)
          .in("okres", SK_OKRESY),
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

      return {
        day,
        maxTemp,
        minTemp,
        maxGust: strongestGust([
          ...(gustRows.data ?? []),
          ...(minuteGusts.data ?? []),
          ...(gustLog.data ?? []),
        ]),
        strikes: strikes.count ?? 0,
      } satisfies DayRecords;
    });
  },
);

/** Najsilnejší náraz dneška na celom Slovensku a zvlášť mimo horských staníc. */
export const getWindDayRecords = createServerFn({ method: "GET" }).handler(
  async (): Promise<GustRecords> => {
    setResponseHeader("Cache-Control", "public, max-age=60, s-maxage=120");
    const day = skToday();
    return edgeCached(`wind-day-records:${day}`, 2 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      // denný záznam (každá stanica raz) sa prepočítava po 10 minútach, najnovšie nárazy doplníme
      const recent = new Date(Date.now() - 30 * 60_000).toISOString();
      const dayStart = skDayStart(day);
      const [log, gusts] = await Promise.all([
        supabase
          .from("station_daily_log")
          .select("station_name, gust:max_gust, measured_at:max_gust_at")
          .eq("country", "SK")
          .eq("day", day)
          .gt("max_gust", 0)
          .lte("max_gust", MAX_GUST_MS)
          .order("max_gust", { ascending: false })
          .limit(1000),
        supabase
          .from("wind_gusts")
          .select("station_name, gust, measured_at")
          .gte("measured_at", recent > dayStart ? recent : dayStart)
          .lte("gust", MAX_GUST_MS)
          .order("gust", { ascending: false })
          .limit(1000),
      ]);
      const error = log.error ?? gusts.error;
      if (error) throw new Error(error.message);
      return gustRecords([...(log.data ?? []), ...(gusts.data ?? [])]);
    });
  },
);
