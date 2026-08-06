import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";
import { detectStorms, dedupKey } from "./lightning.server";

export const LIGHTNING_WINDOW_MS = 15 * 60 * 1000;
const STORM_THRESHOLD = 5;
const STORM_COOLDOWN_MS = 30 * 60 * 1000;

const strikeSchema = z.object({
  time: z.number().int().positive(),
  lat: z.number().min(47).max(50),
  lon: z.number().min(16).max(23),
  okres: z.string().trim().min(2).max(80).nullable().optional(),
});

const batchSchema = z.object({
  strikes: z.array(strikeSchema).max(500),
});

export type StoredStrike = { id: string; time: number; lat: number; lon: number; okres: string | null };

/** Public read of lightning strikes recorded during the last 15 minutes. */
export const listRecentStrikes = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createServerSupabaseClient();
  const since = new Date(Date.now() - LIGHTNING_WINDOW_MS).toISOString();
  const { data, error } = await supabase
    .from("lightning_strikes")
    .select("id, struck_at, lat, lon, okres")
    .gte("struck_at", since)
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

    const oldest = Date.now() - LIGHTNING_WINDOW_MS;
    const rows = data.strikes
      .filter((s) => s.time >= oldest && s.time <= Date.now() + 60_000)
      .map((s) => ({
        struck_at: new Date(s.time).toISOString(),
        lat: s.lat,
        lon: s.lon,
        okres: s.okres ?? null,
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

