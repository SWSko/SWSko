import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "./supabase-helpers";
import {
  addDays,
  addMonths,
  dayReasons,
  mergeDayStations,
  type DayStation,
  type MonthDay,
  type WeatherDay,
} from "./weather-days";
import { SHMU_STATIONS } from "./shmu-stations";
import { bratislavaMidnight } from "./forecast-eval";

/** Kým databáza tabuľku nemá, archív je prázdny – nie chybový. */
const missingTable = (error: { code?: string }) =>
  error.code === "42P01" || error.code === "PGRST205";

const daySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .date();

export type WeatherMonth = {
  month: string;
  /** rozsah celého archívu; null = archív je prázdny */
  first: string | null;
  last: string | null;
  days: MonthDay[];
};

/** Verejné: dni jedného mesiaca; bez zadaného mesiaca ten, v ktorom je posledný uložený deň. */
export const getWeatherMonth = createServerFn({ method: "GET" })
  .validator((input) =>
    z
      .object({
        month: z
          .string()
          .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
          .optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<WeatherMonth> => {
    const supabase = createServerSupabaseClient() as unknown as SupabaseClient;
    const edge = (ascending: boolean) =>
      supabase
        .from("weather_days")
        .select("day")
        .order("day", { ascending })
        .limit(1)
        .maybeSingle();
    const [first, last] = await Promise.all([edge(true), edge(false)]);
    const error = first.error ?? last.error;
    if (error && !missingTable(error)) throw new Error(error.message);
    const firstDay = (first.data?.day as string | undefined) ?? null;
    const lastDay = (last.data?.day as string | undefined) ?? null;
    const month = data.month ?? (lastDay ?? new Date().toISOString()).slice(0, 7);
    if (!firstDay || !lastDay) return { month, first: null, last: null, days: [] };
    const rows = await supabase
      .from("weather_days")
      .select("day, significant, data")
      .gte("day", `${month}-01`)
      .lt("day", `${addMonths(month, 1)}-01`)
      .order("day");
    if (rows.error) throw new Error(rows.error.message);
    return {
      month,
      first: firstDay,
      last: lastDay,
      days: (rows.data ?? []).map((r) => ({
        day: r.day as string,
        reasons: r.significant ? dayReasons(r.data as WeatherDay) : [],
      })),
    };
  });

/** Verejné: hodnoty staníc za deň pre mapu; načíta sa až na stránke dňa. */
export const getDayStations = createServerFn({ method: "GET" })
  .validator((input) => z.object({ day: daySchema }).parse(input))
  .handler(async ({ data }): Promise<DayStation[]> => {
    const supabase = createServerSupabaseClient() as unknown as SupabaseClient;
    const [temps, log] = await Promise.all([
      supabase
        .from("station_daily_extremes")
        .select("station_id, max_temp, min_temp")
        .eq("day", data.day),
      supabase
        .from("station_daily_log")
        .select("station_id, max_temp, min_temp, max_gust, rain")
        .eq("country", "SK")
        .eq("day", data.day),
    ]);
    if (temps.error) throw new Error(temps.error.message);
    if (log.error && !missingTable(log.error)) throw new Error(log.error.message);
    return mergeDayStations(SHMU_STATIONS, temps.data ?? [], log.data ?? []);
  });

export type WeatherDayDetail = {
  day: WeatherDay | null;
  /** susedné významné dni */
  previous: string | null;
  next: string | null;
  /** predpovede SWS zverejnené v ten deň */
  forecasts: Array<{ id: string; title: string }>;
};

/** Verejné: podrobnosti jedného dňa. */
export const getWeatherDay = createServerFn({ method: "GET" })
  .validator((input) => z.object({ day: daySchema }).parse(input))
  .handler(async ({ data }): Promise<WeatherDayDetail> => {
    const supabase = createServerSupabaseClient() as unknown as SupabaseClient;
    const near = (ascending: boolean) => {
      const query = supabase.from("weather_days").select("day").eq("significant", true);
      return (ascending ? query.gt("day", data.day) : query.lt("day", data.day))
        .order("day", { ascending })
        .limit(1)
        .maybeSingle();
    };
    const [row, previous, next, forecasts] = await Promise.all([
      supabase.from("weather_days").select("data").eq("day", data.day).maybeSingle(),
      near(false),
      near(true),
      supabase
        .from("forecasts")
        .select("id, title")
        .eq("is_published", true)
        .gte("published_at", bratislavaMidnight(data.day).toISOString())
        .lt("published_at", bratislavaMidnight(addDays(data.day, 1)).toISOString())
        .order("published_at"),
    ]);
    if (row.error && !missingTable(row.error)) throw new Error(row.error.message);
    const dayOf = (r: { data: unknown }) => (r.data as { day?: string } | null)?.day ?? null;
    return {
      day: (row.data?.data as WeatherDay | undefined) ?? null,
      previous: dayOf(previous),
      next: dayOf(next),
      forecasts: (forecasts.data ?? []) as Array<{ id: string; title: string }>,
    };
  });
