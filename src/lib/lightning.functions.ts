import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";
import { LIGHTNING_WINDOW_MS } from "./lightning-constants";

export type StoredStrike = {
  id: string;
  time: number;
  lat: number;
  lon: number;
  okres: string | null;
};

/** Public read of lightning strikes recorded during the last 15 minutes. */
export const listRecentStrikes = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const since = new Date(Date.now() - LIGHTNING_WINDOW_MS).toISOString();
  const { data, error } = await supabase
    .from("lightning_strikes")
    .select("id, struck_at, lat, lon, okres")
    .gte("struck_at", since)
    .not("okres", "is", null)
    .order("struck_at", { ascending: true })
    .limit(2000);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    time: new Date(row.struck_at).getTime(),
    lat: Number(row.lat),
    lon: Number(row.lon),
    okres: row.okres,
  })) satisfies StoredStrike[];
});

const boxSchema = z.object({
  minLat: z.number().min(-90).max(90),
  maxLat: z.number().min(-90).max(90),
  minLon: z.number().min(-180).max(180),
  maxLon: z.number().min(-180).max(180),
});

/**
 * Výboje za posledných 15 minút v ľubovoľnom rámci (aj mimo SR).
 * Používajú ho mapy krajín, ktoré si vlastnú históriu neukladajú.
 */
export const listStrikesInBox = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => boxSchema.parse(input))
  .handler(async ({ data }) => {
    const supabase = createServerSupabaseClient();
    const since = new Date(Date.now() - LIGHTNING_WINDOW_MS).toISOString();
    const { data: rows, error } = await supabase
      .from("lightning_strikes")
      .select("id, struck_at, lat, lon, okres")
      .gte("struck_at", since)
      .gte("lat", data.minLat)
      .lte("lat", data.maxLat)
      .gte("lon", data.minLon)
      .lte("lon", data.maxLon)
      .order("struck_at", { ascending: true })
      .limit(3000);
    if (error) throw new Error(error.message);
    return (rows ?? []).map((row) => ({
      id: row.id,
      time: new Date(row.struck_at).getTime(),
      lat: Number(row.lat),
      lon: Number(row.lon),
      okres: row.okres,
    })) satisfies StoredStrike[];
  });

/** História výbojov za posledné 3 hodiny pre časovú os na mape bleskov. */
export const listStrikeHistory = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const since = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("lightning_strikes")
    .select("id, struck_at, lat, lon, okres")
    .gte("struck_at", since)
    .not("okres", "is", null)
    .order("struck_at", { ascending: true })
    .limit(20000);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    time: new Date(row.struck_at).getTime(),
    lat: Number(row.lat),
    lon: Number(row.lon),
    okres: row.okres,
  })) satisfies StoredStrike[];
});
