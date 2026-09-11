import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";

export type StationPrecipSum = {
  stationId: string;
  /** úhrn zrážok za zvolené obdobie [mm] */
  mm: number;
  /** čas posledného merania so zrážkami v období (ISO) */
  lastAt: string;
};

/**
 * Úhrn zrážok nameraný stanicami SHMÚ za posledných `hours` hodín.
 * Počíta sa z uložených 10-minútových meraní (station_history),
 * takže SHMÚ nedostáva žiadne nové dopyty.
 */
export const getStationPrecipSums = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z
      .object({ hours: z.union([z.literal(1), z.literal(6), z.literal(24)]).default(24) })
      .parse(input ?? {}),
  )
  .handler(async ({ data }): Promise<StationPrecipSum[]> => {
    const supabase = createServerSupabaseClient();
    const since = new Date(Date.now() - data.hours * 3600_000).toISOString();
    const { data: rows, error } = await supabase
      .from("station_history")
      .select("station_id, rain, measured_at")
      .gte("measured_at", since)
      .gt("rain", 0)
      .order("measured_at", { ascending: true })
      .limit(20000);
    if (error) throw error;

    const acc = new Map<string, StationPrecipSum>();
    // každý záznam je úhrn za posledných ~10 minút — záznamy bližšie
    // ako 9 minút by sa prekrývali, preto ich preskočíme
    const lastCounted = new Map<string, number>();
    for (const r of rows ?? []) {
      const rain = Number(r.rain);
      if (!Number.isFinite(rain) || rain <= 0) continue;
      const ts = Date.parse(r.measured_at);
      const prevTs = lastCounted.get(r.station_id);
      if (prevTs != null && ts - prevTs < 9 * 60_000) continue;
      lastCounted.set(r.station_id, ts);
      const cur =
        acc.get(r.station_id) ??
        ({ stationId: r.station_id, mm: 0, lastAt: r.measured_at } as StationPrecipSum);
      cur.mm += rain;
      if (r.measured_at > cur.lastAt) cur.lastAt = r.measured_at;
      acc.set(r.station_id, cur);
    }
    return [...acc.values()].map((s) => ({ ...s, mm: Math.round(s.mm * 100) / 100 }));
  });
