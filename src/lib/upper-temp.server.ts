import type { UpperLevel, UpperModel, UpperTempData } from "@/lib/upper-temp";
import { UPPER_MODEL_CONFIG, supportsUpperPoint } from "@/lib/upper-temp-models";
import { usableUpperBatch, UPPER_VARIABLES, type UpperPoint } from "@/lib/upper-temp-cache";

// European grid fetched in cached batches to stay within the free source's per-minute budget.
// ICON uses a finer 1° grid (its native resolution is ~13 km); GFS keeps 2°.
const axis = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const BATCH = 100;
const BATCH_FRESH_MS = 3 * 60 * 60_000;
const MAX_FETCHES_PER_CALL = 4;
const VARS = UPPER_VARIABLES;

type Point = UpperPoint;
let sourceRetryAt = 0;
const modelInflight = new Map<UpperModel, Promise<UpperTempData>>();

export class GridPendingError extends Error {}

export async function fetchUpperTemp(model: UpperModel, level: UpperLevel): Promise<UpperTempData> {
  const running = modelInflight.get(model);
  if (running) {
    const previous = await running;
    if (previous.level === level) return previous;
    return fetchUpperTemp(model, level);
  }
  const task = loadUpperTemp(model, level);
  modelInflight.set(model, task);
  try { return await task; } finally { modelInflight.delete(model); }
}

async function loadUpperTemp(model: UpperModel, level: UpperLevel): Promise<UpperTempData> {
  if (model === "icon") {
    const { loadIconDwd } = await import("@/lib/upper-temp-dwd.server");
    return loadIconDwd(level);
  }
  const config = UPPER_MODEL_CONFIG[model];
  const LATS = axis(32, config.north, config.step);
  const LONS = axis(-24, 44, config.step);
  const grid = LATS.flatMap((lat) => LONS.map((lon) => ({ lat, lon })));
  const locations = grid.map((p, index) => ({ ...p, index })).filter((p) => supportsUpperPoint(model, p.lat, p.lon));
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const starts = Array.from({ length: Math.ceil(locations.length / BATCH) }, (_, i) => i * BATCH);
  const keys = starts.map((s) => `upper-temp-v3-${model}-${s}`);
  const { data: rows, error: readError } = await supabaseAdmin.from("weather_data_cache").select("cache_key,payload,fetched_at").in("cache_key", keys);
  if (readError) throw new Error("Uložené dáta modelu sa nepodarilo načítať.");
  const stored = new Map((rows ?? []).map((r) => [r.cache_key as string, r as { payload: unknown; fetched_at: string }]));
  const batches: (Point[] | null)[] = [];
  let fetches = 0;
  const nowHour = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  const currentMs = nowHour - (new Date(nowHour).getUTCHours() % 3) * 3_600_000;
  const currentTime = new Date(currentMs).toISOString().slice(0, 16);
  const hasMissing = starts.some((start, i) => !usableUpperBatch(stored.get(keys[i])?.payload, locations.slice(start, start + BATCH).length, currentTime));
  for (const [i, start] of starts.entries()) {
    const batch = locations.slice(start, start + BATCH);
    const hit = stored.get(keys[i]);
    const hitPoints = usableUpperBatch(hit?.payload, batch.length, currentTime) ? hit?.payload as Point[] : null;
    const fresh = hitPoints && hit && Date.now() - Date.parse(hit.fetched_at) < BATCH_FRESH_MS;
    if (fresh || (hasMissing && hitPoints) || Date.now() < sourceRetryAt || fetches >= MAX_FETCHES_PER_CALL) { batches.push(hitPoints); continue; }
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
      if (!res.ok) {
        const detail = await res.text();
        if (res.status === 429) {
          const retry = Number(res.headers.get("retry-after"));
          const delay = retry > 0 ? retry * 1000 : detail.includes("Hourly") ? 60 * 60_000 : detail.includes("Daily") ? 24 * 60 * 60_000 : 60_000;
          sourceRetryAt = Date.now() + delay;
        }
        console.warn("Upper-air source unavailable", model, res.status);
        throw new Error(`status ${res.status}`);
      }
      const raw = (await res.json()) as Point[] | Point;
      const result = Array.isArray(raw) ? raw : [raw];
      if (result.length !== batch.length) throw new Error("incomplete");
      const now = new Date().toISOString();
      const { error: writeError } = await supabaseAdmin.from("weather_data_cache").upsert({ cache_key: keys[i], payload: result as never, fetched_at: now, updated_at: now });
      if (writeError) throw new Error("cache write failed");
      stored.set(keys[i], { payload: result, fetched_at: now });
      batches.push(result);
    } catch {
      fetches = MAX_FETCHES_PER_CALL;
      batches.push(hitPoints);
    }
  }
  const ready = batches.filter(Boolean).length;
  if (ready < batches.length) throw new GridPendingError(Date.now() < sourceRetryAt
    ? `Zdroj dočasne obmedzil požiadavky. Ďalší pokus po ${new Date(sourceRetryAt).toLocaleTimeString("sk-SK", { timeZone: "Europe/Bratislava", hour: "2-digit", minute: "2-digit" })}`
    : `Pripravujem dáta (${ready}/${batches.length})`);

  // Align all batches on a common start hour so a frame never mixes model runs' time axes.
  const complete = batches.filter((b): b is Point[] => b !== null);
  const firstTimes = complete.map((b) => b[0]?.hourly?.time[0]);
  if (firstTimes.some((t) => !t)) throw new Error("Bez aktuálnych dát modelu");
  const startMs = Math.max(...firstTimes.map((t) => Date.parse(`${t}Z`)));
  const firstMs = Math.max(startMs, nowHour - (new Date(nowHour).getUTCHours() % 3) * 3_600_000);
  const key = `temperature_${level}hPa`;
  const gphKey = `geopotential_height_${level}hPa`;
  const times: string[] = [];
  const values: (number | null)[][] = [];
  const gph: (number | null)[][] = [];
  const mslp: (number | null)[][] = [];
  const num = (v: unknown, scale: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.round((v / scale) * 10) / 10 : null;
  for (let h = 0; h <= 72; h += 3) {
    const iso = new Date(firstMs + h * 3_600_000).toISOString().slice(0, 16);
    const frame: (number | null)[] = Array(grid.length).fill(null);
    const gFrame: (number | null)[] = Array(grid.length).fill(null);
    const pFrame: (number | null)[] = Array(grid.length).fill(null);
    let ok = true;
    let pointIndex = 0;
    for (const b of complete) for (const p of b) {
      const idx = p.hourly?.time.indexOf(iso) ?? -1;
      const v = idx >= 0 ? p.hourly?.[key]?.[idx] : null;
      if (idx < 0) ok = false;
      frame[locations[pointIndex].index] = typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : null;
      if (idx >= 0) {
        gFrame[locations[pointIndex].index] = num(p.hourly?.[gphKey]?.[idx], 10); // m → dam
        pFrame[locations[pointIndex].index] = num(p.hourly?.pressure_msl?.[idx], 1);
      }
      pointIndex++;
    }
    if (!ok || !frame.some((v) => v !== null)) break;
    times.push(`${iso}:00Z`);
    values.push(frame);
    gph.push(gFrame);
    mslp.push(pFrame);
  }
  if (!times.length) throw new Error("Bez aktuálnych dát modelu");
  const fetchedAt = new Date(Math.min(...keys.map((key) => Date.parse(stored.get(key)?.fetched_at ?? new Date().toISOString())))).toISOString();
  const has = (f: (number | null)[][]) => f.some((row) => row.some((v) => v != null));
  return {
    model, level, lats: LATS, lons: LONS, times, values,
    ...(has(gph) ? { gph } : {}),
    ...(has(mslp) ? { mslp } : {}),
    generatedAt: new Date().toISOString(), fetchedAt };
}
