import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "./supabase-helpers";
import { addDays, type WeatherDay } from "./weather-days";
import { bratislavaMidnight } from "./forecast-eval";

/** Kým databáza tabuľku nemá, archív je prázdny – nie chybový. */
const missingTable = (error: { code?: string }) =>
  error.code === "42P01" || error.code === "PGRST205";

/** Verejné: významné dni od najnovšieho (najviac posledných 400). */
export const getWeatherArchive = createServerFn({ method: "GET" }).handler(
  async (): Promise<WeatherDay[]> => {
    const supabase = createServerSupabaseClient() as unknown as SupabaseClient;
    const { data, error } = await supabase
      .from("weather_days")
      .select("data")
      .eq("significant", true)
      .order("day", { ascending: false })
      .limit(400);
    if (error) {
      if (missingTable(error)) return [];
      throw new Error(error.message);
    }
    return (data ?? []).map((r) => r.data as WeatherDay);
  },
);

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
  .validator((input) =>
    z
      .object({
        day: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .date(),
      })
      .parse(input),
  )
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
