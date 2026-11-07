import type { UpperLevel, UpperModel, UpperTempData } from "@/lib/upper-temp";
import { UPPER_MODEL_CONFIG, supportsUpperPoint } from "@/lib/upper-temp-models";

// European grid fetched in cached batches to stay within the free source's per-minute budget.
// ICON uses a finer 1° grid (its native resolution is ~13 km); GFS keeps 2°.
const axis = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const BATCH = 100;
const BATCH_FRESH_MS = 3 * 60 * 60_000;
const MAX_FETCHES_PER_CALL = 4;
const VARS = ["temperature_850hPa", "temperature_700hPa", "temperature_500hPa"];

type Point = { hourly?: Record<string, (number | null)[] | string[]> & { time: string[] } };

export class GridPendingError extends Error {}

export async function fetchUpperTemp(model: UpperModel, level: UpperLevel): Promise<UpperTempData> {
  const config = UPPER_MODEL_CONFIG[model];
  const LATS = axis(32, config.north, config.step);
  const LONS = axis(-24, 44, config.step);
  const grid = LATS.flatMap((lat) => LONS.map((lon) => ({ lat, lon })));
  const locations = grid.map((p, index) => ({ ...p, index })).filter((p) => supportsUpperPoint(model, p.lat, p.lon));
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const starts = Array.from({ length: Math.ceil(locations.length / BATCH) }, (_, i) => i * BATCH);
  const keys = starts.map((s) => `upper-temp-v2-${model}-${s}`);
  const { data: rows } = await supabaseAdmin.from("weather_data_cache").select("cache_key,payload,fetched_at").in("cache_key", keys);
  const stored = new Map((rows ?? []).map((r) => [r.cache_key as string, r as { payload: unknown; fetched_at: string }]));
  const batches: (Point[] | null)[] = [];
  let fetches = 0;
  for (const [i, start] of starts.entries()) {
    const batch = locations.slice(start, start + BATCH);
    const hit = stored.get(keys[i]);
    // Batches older than a day no longer overlap the current time axis, so they cannot fill a frame.
    const usable = hit && Date.now() - Date.parse(hit.fetched_at) < 24 * 60 * 60_000;
    const hitPoints = usable && Array.isArray(hit.payload) && hit.payload.length === batch.length ? hit.payload as Point[] : null;
    const fresh = hitPoints && hit && Date.now() - Date.parse(hit.fetched_at) < BATCH_FRESH_MS;
    if (fresh || fetches >= MAX_FETCHES_PER_CALL) { batches.push(hitPoints); continue; }
    fetches++;
    const params = new URLSearchParams({
      latitude: batch.map((p) => p.lat).join(","),
      longitude: batch.map((p) => p.lon).join(","),
      hourly: VARS.join(","),
      models: config.providerId,
      forecast_days: "4",
      timezone: "GMT",
    });
    try {
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const raw = (await res.json()) as Point[] | Point;
      const result = Array.isArray(raw) ? raw : [raw];
      if (result.length !== batch.length) throw new Error("incomplete");
      const now = new Date().toISOString();
      await supabaseAdmin.from("weather_data_cache").upsert({ cache_key: keys[i], payload: result as never, fetched_at: now, updated_at: now });
      batches.push(result);
    } catch {
      fetches = MAX_FETCHES_PER_CALL;
      batches.push(hitPoints);
    }
  }
  const ready = batches.filter(Boolean).length;
  if (ready < batches.length) throw new GridPendingError(`Pripravujem dáta (${ready}/${batches.length})`);

  // Align all batches on a common start hour so a frame never mixes model runs' time axes.
  const complete = batches.filter((b): b is Point[] => b !== null);
  const firstTimes = complete.map((b) => b[0]?.hourly?.time[0]);
  if (firstTimes.some((t) => !t)) throw new Error("Bez aktuálnych dát modelu");
  const startMs = Math.max(...firstTimes.map((t) => Date.parse(`${t}Z`)));
  const nowHour = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  const firstMs = Math.max(startMs, nowHour - (new Date(nowHour).getUTCHours() % 3) * 3_600_000);
  const key = `temperature_${level}hPa`;
  const times: string[] = [];
  const values: (number | null)[][] = [];
  for (let h = 0; h <= 72; h += 3) {
    const iso = new Date(firstMs + h * 3_600_000).toISOString().slice(0, 16);
    const frame: (number | null)[] = Array(grid.length).fill(null);
    let ok = true;
    let pointIndex = 0;
    for (const b of complete) for (const p of b) {
      const idx = p.hourly?.time.indexOf(iso) ?? -1;
      const v = idx >= 0 ? p.hourly?.[key]?.[idx] : null;
      if (idx < 0) ok = false;
      frame[locations[pointIndex].index] = typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : null;
      pointIndex++;
    }
    if (!ok || !frame.some((v) => v !== null)) break;
    times.push(`${iso}:00Z`);
    values.push(frame);
  }
  if (!times.length) throw new Error("Bez aktuálnych dát modelu");
  return { model, level, lats: LATS, lons: LONS, times, values, generatedAt: new Date().toISOString() };
}
