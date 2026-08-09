import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";

const pointSchema = z.object({
  measured_at: z.string(),
  temp: z.union([z.number(), z.string()]).nullable().transform((v) => (v === null ? null : Number(v))),
  wind: z.union([z.number(), z.string()]).nullable().transform((v) => (v === null ? null : Number(v))),
  gust: z.union([z.number(), z.string()]).nullable().transform((v) => (v === null ? null : Number(v))),
});

export type StationHistoryPoint = z.infer<typeof pointSchema>;

/** Priebeh teploty a vetra jednej stanice za posledných 24 hodín. */
export const getStationHistory = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ stationId: z.string().max(40) }).parse(input))
  .handler(async ({ data }): Promise<StationHistoryPoint[]> => {
    const supabase = createServerSupabaseClient();
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { data: rows, error } = await supabase
      .from("station_history")
      .select("measured_at, temp, wind, gust")
      .eq("station_id", data.stationId)
      .gte("measured_at", since)
      .order("measured_at", { ascending: true })
      .limit(200);
    if (error) throw error;
    return z.array(pointSchema).parse(rows ?? []);
  });
