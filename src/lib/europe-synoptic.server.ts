import { contours } from "d3-contour";
import type { SynopticData, SynopticFrame, PressureCenter } from "@/lib/synoptic";

// A synoptic-scale pressure grid, not a high-resolution front analysis.
const LATS = Array.from({ length: 21 }, (_, i) => 32 + i * 2);
const LONS = Array.from({ length: 33 }, (_, i) => -18 + i * 2);
type Point = { hourly?: { time: string[]; pressure_msl: (number | null)[] } };
const batches = new Map<number, { at: number; points: Point[] }>();

export async function fetchEuropeanPressure(): Promise<SynopticData> {
  const locations = LATS.flatMap((lat) => LONS.map((lon) => ({ lat, lon })));
  const points: Point[] = [];
  // Sequential bounded batches also stay within the published runtime connection budget.
  for (let start = 0; start < locations.length; start += 100) {
    const batch = locations.slice(start, start + 100);
    const hit = batches.get(start);
    if (hit && Date.now() - hit.at < 30 * 60_000) { points.push(...hit.points); continue; }
    const params = new URLSearchParams({
      latitude: batch.map((p) => p.lat).join(","), longitude: batch.map((p) => p.lon).join(","),
      hourly: "pressure_msl", models: "icon_global", forecast_days: "3", timezone: "GMT",
    });
    let response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(20_000) });
    if (response.status === 429) {
      const reason = await response.text();
      if (!reason.toLowerCase().includes("minutely")) throw new Error("European pressure source rate limit");
      await new Promise((resolve) => setTimeout(resolve, 62_000));
      response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(20_000) });
    }
    if (!response.ok) throw new Error(`European pressure source unavailable (${response.status})`);
    const raw = await response.json() as Point[] | Point;
    const result = Array.isArray(raw) ? raw : [raw];
    if (result.length !== batch.length) throw new Error("Incomplete European pressure grid");
    batches.set(start, { at: Date.now(), points: result });
    points.push(...result);
  }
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