import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { cached } from "@/lib/server-cache";
import { createServerSupabaseClient } from "@/lib/supabase-helpers";

export type StationRecords = {
  maxTemp: number | null;
  maxTempAt: string | null;
  minTemp: number | null;
  minTempAt: string | null;
  maxGust: number | null;
  maxGustAt: string | null;
  maxRainDay: number | null;
  maxRainDate: string | null;
  sinceDay: string | null;
};

/** Rekordy jednej meteostanice (predpočítané dennou úlohou). */
export const getStationRecords = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ stationId: z.string().max(40) }).parse(input))
  .handler(async ({ data }): Promise<StationRecords | null> => {
    setResponseHeader("Cache-Control", "public, max-age=600, s-maxage=1800");
    return cached(`station-records:${data.stationId}`, 30 * 60_000, async () => {
      const supabase = createServerSupabaseClient();
      const { data: row } = await supabase
        .from("station_records")
        .select(
          "max_temp, max_temp_at, min_temp, min_temp_at, max_gust, max_gust_at, max_rain_day, max_rain_date, since_day",
        )
        .eq("station_id", data.stationId)
        .maybeSingle();
      if (!row) return null;
      const n = (v: unknown) => (v == null ? null : Number(v));
      return {
        maxTemp: n(row.max_temp),
        maxTempAt: row.max_temp_at,
        minTemp: n(row.min_temp),
        minTempAt: row.min_temp_at,
        maxGust: n(row.max_gust),
        maxGustAt: row.max_gust_at,
        maxRainDay: n(row.max_rain_day),
        maxRainDate: row.max_rain_date,
        sinceDay: row.since_day,
      };
    });
  });