import { contours } from "d3-contour";
import type { SynopticData, SynopticFrame, PressureCenter } from "@/lib/synoptic";

// A synoptic-scale pressure grid, not a high-resolution front analysis.
const LATS = Array.from({ length: 21 }, (_, i) => 32 + i * 2);
const LONS = Array.from({ length: 33 }, (_, i) => -18 + i * 2);
type Point = { hourly?: { time: string[]; pressure_msl: (number | null)[] } };
const BATCH = 100;
const BATCH_FRESH_MS = 3 * 60 * 60_000;
const MAX_FETCHES_PER_CALL = 3; // stays below the source's per-minute location budget

export async function fetchEuropeanPressure(): Promise<SynopticData> {
  const locations = LATS.flatMap((lat) => LONS.map((lon) => ({ lat, lon })));
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const starts = Array.from({ length: Math.ceil(locations.length / BATCH) }, (_, i) => i * BATCH);
  const keys = starts.map((s) => `icon-europe-pressure-batch-v1-${s}`);
  const { data: rows } = await supabaseAdmin.from("weather_data_cache").select("cache_key,payload,fetched_at").in("cache_key", keys);
  const stored = new Map((rows ?? []).map((r) => [r.cache_key as string, r as { payload: unknown; fetched_at: string }]));
  const batchPoints: (Point[] | null)[] = [];
  let fetches = 0;
  for (const [i, start] of starts.entries()) {
    const batch = locations.slice(start, start + BATCH);
    const hit = stored.get(keys[i]);
    const hitPoints = Array.isArray(hit?.payload) && (hit!.payload as Point[]).length === batch.length ? hit!.payload as Point[] : null;
    const fresh = hitPoints && Date.now() - Date.parse(hit!.fetched_at) < BATCH_FRESH_MS;
    if (fresh || fetches >= MAX_FETCHES_PER_CALL) { batchPoints.push(hitPoints); continue; }
    fetches++;
    const params = new URLSearchParams({
      latitude: batch.map((p) => p.lat).join(","), longitude: batch.map((p) => p.lon).join(","),
      hourly: "pressure_msl", models: "icon_global", forecast_days: "2", timezone: "GMT",
    });
    try {
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const raw = await response.json() as Point[] | Point;
      const result = Array.isArray(raw) ? raw : [raw];
      if (result.length !== batch.length) throw new Error("incomplete");
      const now = new Date().toISOString();
      await supabaseAdmin.from("weather_data_cache").upsert({ cache_key: keys[i], payload: result as never, fetched_at: now, updated_at: now });
      batchPoints.push(result);
    } catch {
      fetches = MAX_FETCHES_PER_CALL; // source limited: stop and reuse stored batches
      batchPoints.push(hitPoints);
    }
  }
  if (batchPoints.some((b) => !b)) throw new Error("European pressure grid still incomplete");
  // All batches must describe the same forecast hours, otherwise mixing runs would distort isobars.
  const firstTimes = batchPoints[0]![0]?.hourly?.time ?? [];
  const startTime = Math.max(...batchPoints.map((b) => Date.parse(`${b![0]?.hourly?.time?.[0]}Z`)));
  const points: Point[] = batchPoints.flatMap((b) => {
    const offset = (b![0]?.hourly?.time ?? []).indexOf(new Date(startTime).toISOString().slice(0, 16));
    return b!.map((p) => ({ hourly: { time: p.hourly!.time.slice(offset), pressure_msl: p.hourly!.pressure_msl.slice(offset) } }));
  });
  void firstTimes;
  const times = points[0]?.hourly?.time ?? [];
  const first = times.findIndex((time) => Date.parse(`${time}Z`) >= Date.now() - 30 * 60_000);
  if (first < 0 || !times[first + 24]) throw new Error("European pressure forecast has no current coverage");
  const frames: SynopticFrame[] = Array.from({ length: 9 }, (_, offset) => {
    const index = first + offset * 3;
    const values = points.map((p) => p.hourly?.pressure_msl[index]);
    if (values.some((v) => typeof v !== "number" || !Number.isFinite(v))) throw new Error("Missing European pressure values");
    const grid = values as number[];
    const levels = Array.from({ length: 25 }, (_, i) => 940 + i * 5);
    const isobars = contours().size([LONS.length, LATS.length]).thresholds(levels)(grid).flatMap((shape) =>
      shape.coordinates.flatMap((polygon) => polygon.flatMap((ring) => {
        // D3 closes contours on the grid edge. Split there rather than inventing edge isobars.
        const lines: [number, number][][] = [];
        let line: [number, number][] = [];
        for (const [x, y] of ring) {
          if (x <= 0 || y <= 0 || x >= LONS.length || y >= LATS.length) {
            if (line.length > 1) lines.push(line);
            line = [];
          } else line.push([32 + (y - 0.5) * 2, -18 + (x - 0.5) * 2]);
        }
        if (line.length > 1) lines.push(line);
        return lines.map((points) => ({ value: shape.value, points }));
      })),
    );
    const candidates: PressureCenter[] = [];
    for (let r = 1; r < LATS.length - 1; r++) for (let c = 1; c < LONS.length - 1; c++) {
      const value = grid[r * LONS.length + c];
      const neighbors = [-1, 0, 1].flatMap((dr) => [-1, 0, 1].filter((dc) => dr !== 0 || dc !== 0).map((dc) => grid[(r + dr) * LONS.length + c + dc]));
      if (neighbors.every((v) => value > v) && value - Math.min(...neighbors) >= 1) candidates.push({ kind: "high", value: Math.round(value), lat: LATS[r], lon: LONS[c] });
      if (neighbors.every((v) => value < v) && Math.max(...neighbors) - value >= 1) candidates.push({ kind: "low", value: Math.round(value), lat: LATS[r], lon: LONS[c] });
    }
    const centers = candidates.filter((p, i) => !candidates.slice(0, i).some((q) => q.kind === p.kind && Math.hypot(q.lat - p.lat, (q.lon - p.lon) * 0.65) < 5));
    return { validTime: `${times[index]}Z`, offsetHours: offset * 3, isobars, centers, fronts: [] };
  });
  return { modelRun: "", generatedAt: new Date().toISOString(), source: "DWD ICON via Open-Meteo", frames, frontsStatus: "unavailable", gridResolutionDegrees: 2 };
}