import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";

const inputSchema = z.object({ stationIds: z.array(z.string().max(40)).min(1).max(12) });

/** Zmena teploty za posledné ~2 hodiny pre zadané stanice (°C). */
export const getTempTrends = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<Record<string, number>> => {
    const supabase = createServerSupabaseClient();
    const since = new Date(Date.now() - 3 * 3600_000).toISOString();
    const { data: rows, error } = await supabase
      .from("station_history")
      .select("station_id, measured_at, temp")
      .in("station_id", data.stationIds)
      .gte("measured_at", since)
      .order("measured_at", { ascending: true })
      .limit(1000);
    if (error) throw error;

    const byStation = new Map<string, Array<{ t: number; temp: number }>>();
    for (const row of rows ?? []) {
      if (row.temp === null) continue;
      const list = byStation.get(row.station_id) ?? [];
      list.push({ t: new Date(row.measured_at).getTime(), temp: Number(row.temp) });
      byStation.set(row.station_id, list);
    }

    const out: Record<string, number> = {};
    for (const [id, list] of byStation) {
      const last = list[list.length - 1];
      if (!last) continue;
      // referenčný bod čo najbližšie k -2 h, minimálne 45 minút dozadu
      const target = last.t - 2 * 3600_000;
      let ref: { t: number; temp: number } | null = null;
      for (const p of list) {
        if (last.t - p.t < 45 * 60_000) break;
        if (!ref || Math.abs(p.t - target) < Math.abs(ref.t - target)) ref = p;
      }
      if (!ref) continue;
      out[id] = Math.round((last.temp - ref.temp) * 10) / 10;
    }
    return out;
  });
