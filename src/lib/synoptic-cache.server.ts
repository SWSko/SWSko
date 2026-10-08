import type { SynopticData } from "@/lib/synoptic";

const CACHE_KEY = "icon-eu-synoptic-v1";
const FRESH_MS = 30 * 60_000;

type CacheRow = {
  payload: SynopticData;
  fetched_at: string;
};

function isSynopticData(value: unknown): value is SynopticData {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SynopticData>;
  return Array.isArray(candidate.frames) && candidate.frames.length > 0;
}

export async function loadSharedSynopticData(domain: "region" | "europe" = "region"): Promise<SynopticData> {
  const cacheKey = domain === "europe" ? "icon-europe-pressure-v1" : CACHE_KEY;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: cachedRow } = await supabaseAdmin
    .from("weather_data_cache")
    .select("payload,fetched_at")
    .eq("cache_key", cacheKey)
    .maybeSingle();

  const cached = cachedRow as CacheRow | null;
  const cachedPayload = cached && isSynopticData(cached.payload) ? cached.payload : null;
  const cacheAge = cached ? Date.now() - new Date(cached.fetched_at).getTime() : Number.POSITIVE_INFINITY;
  if (cachedPayload && cacheAge < FRESH_MS) return cachedPayload;

  try {
    const fresh = domain === "europe"
      ? await (await import("@/lib/europe-synoptic.server")).fetchEuropeanPressure()
      : await (await import("@/lib/synoptic")).loadSynopticData();
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin.from("weather_data_cache").upsert({
      cache_key: cacheKey,
      payload: fresh,
      fetched_at: now,
      updated_at: now,
    });
    if (error) console.error("Synoptic cache write failed", error.message);
    return fresh;
  } catch (error) {
    if (cachedPayload) return cachedPayload;
    throw error;
  }
}