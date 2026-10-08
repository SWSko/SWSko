import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";
import { detectStorms, dedupKey, loadLightningDistricts, resolveOkres } from "./lightning.server";
import { getRequestUrl } from "@tanstack/react-start/server";
import { LIGHTNING_WINDOW_MS } from "./lightning-constants";

const strikeSchema = z.object({
  time: z.number().int().positive(),
  lat: z.number().min(45.3).max(55.4),
  lon: z.number().min(9).max(24.8),
  okres: z.string().trim().min(2).max(80).nullable().optional(),
});

const batchSchema = z.object({
  strikes: z.array(strikeSchema).max(500),
});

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

/**
 * Stores a batch of live strikes reported by a browser. Duplicates coming from
 * several visitors watching the same storm are ignored. After writing, district
 * counts are evaluated server-side and an automatic storm report is created
 * when a district reaches the threshold.
 */
export const ingestStrikes = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => batchSchema.parse(input))
  .handler(async ({ data }) => {
    if (!data.strikes.length) return { stored: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const districts = await loadLightningDistricts(new URL(getRequestUrl()).origin);

    const oldest = Date.now() - LIGHTNING_WINDOW_MS;
    const rows = data.strikes
      .filter((s) => s.time >= oldest && s.time <= Date.now() + 60_000)
      .map((s) => ({
        struck_at: new Date(s.time).toISOString(),
        lat: s.lat,
        lon: s.lon,
        okres: resolveOkres(districts, s.lat, s.lon),
        dedup_key: dedupKey(s.time, s.lat, s.lon),
      }));
    if (!rows.length) return { stored: 0 };

    const { error } = await supabaseAdmin
      .from("lightning_strikes")
      .upsert(rows, { onConflict: "dedup_key", ignoreDuplicates: true });
    if (error) throw new Error(error.message);

    await detectStorms(supabaseAdmin);
    return { stored: rows.length };
  });
