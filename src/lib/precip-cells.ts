/**
 * Zhlukovanie radarovej mriežky do súvislých „zrážkových buniek“
 * a ich priradenie k okresom.
 */
import { cellSizeKm, type PrecipGrid, type PrecipLevel } from "@/lib/precip-field";
import {
  erodeLevels,
  forEachCluster,
  robustLevel,
  clusterPasses,
  DEFAULT_CLUSTER_OPTIONS,
  type PrecipClusterOptions,
} from "@/lib/precip-clusters";

const KM_PER_DEG_LAT = 111.32;
const BUFFER_KM = 2;

export type PrecipCell = {
  id: string;
  center: [number, number];
  /** obrys oblasti so zrážkami */
  hull: [number, number][];
  /** obrys jadra (silný dážď), ak existuje */
  coreHull: [number, number][];
  maxLevel: PrecipLevel;
  areaKm2: number;
  bearing: number | null;
  okresy: string[];
  label: string;
  points: [number, number][];
  /** presné radarové body zhluku (index v mriežke + úroveň) */
  pixels: { idx: number; level: number }[];
  /** body so silným dažďom */
  corePoints: [number, number][];
  /** približná veľkosť jednej radarovej bunky v stupňoch */
  cellDeg: { lat: number; lon: number };
};

/** Konvexný obal množiny bodov s malým odstupom (v km). */
function hullOf(points: [number, number][], bufferKm = BUFFER_KM): [number, number][] {
  if (points.length < 3) return points;
  const pts = [...points].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);
  const lower: [number, number][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
      lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
      upper.pop();
    upper.push(p);
  }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  if (hull.length < 3) return hull;
  const cLat = hull.reduce((s, p) => s + p[0], 0) / hull.length;
  const cLon = hull.reduce((s, p) => s + p[1], 0) / hull.length;
  const dLat = bufferKm / KM_PER_DEG_LAT;
  const dLon = bufferKm / (KM_PER_DEG_LAT * Math.cos((cLat * Math.PI) / 180));
  return hull.map(([lat, lon]): [number, number] => {
    const vy = lat - cLat;
    const vx = lon - cLon;
    const len = Math.hypot(vy, vx) || 1;
    return [lat + (vy / len) * dLat, lon + (vx / len) * dLon];
  });
}

export type OkresPrecip = { name: string; maxLevel: PrecipLevel; cells: number };

export type PrecipAnalysis = {
  cells: PrecipCell[];
  okresy: OkresPrecip[];
  /** podiel zasiahnutého územia v % */
  coveragePct: number;
};

/** Zhluky zrážok z mriežky + prehľad podľa okresov. */
export function analyzePrecip(
  grid: PrecipGrid,
  resolveOkres: (lat: number, lon: number) => string | null,
  thresholds: PrecipClusterOptions = {},
): PrecipAnalysis {
  const opts = { ...DEFAULT_CLUSTER_OPTIONS, ...thresholds };
  const { cols, rows } = grid;
  // erózia šumu (spoločná s serverovou detekciou)
  const levels = erodeLevels(grid.levels, cols, rows, opts.erodeMinNeighbors);
  const cells: PrecipCell[] = [];
  const okresTally = new Map<string, { maxLevel: number; cells: number }>();
  let wetInSk = 0;
  let totalInSk = 0;

  forEachCluster(levels, cols, rows, (members, start) => {
    // len body nad územím SR (podľa okresov)
    // veľkosť oblasti sa počíta z celého zhluku (aj za hranicou),
    // priradenie k okresom len z bodov nad SR
    const inside: { lat: number; lon: number; level: number; okres: string; idx: number }[] = [];
    let clusterLatSum = 0;
    for (const idx of members) {
      const cx = idx % cols;
      const cy = (idx - cx) / cols;
      const lat = grid.latOf(cy);
      const lon = grid.lonOf(cx);
      clusterLatSum += lat;
      const okres = resolveOkres(lat, lon);
      if (!okres) continue;
      inside.push({ lat, lon, level: levels[idx], okres, idx });
    }
    if (!inside.length) return;

    const cLat = clusterLatSum / members.length;
    const size0 = cellSizeKm(cLat);
    const area0 = members.length * size0.w * size0.h;
    const maxLvl0 = robustLevel(
      inside.map((p) => p.level),
      opts.levelMinCells,
    );
    const strongCells = inside.reduce((s, p) => s + (p.level >= 2 ? 1 : 0), 0);
    // drobné plôšky sú šum; intenzívne jadro prejde aj pri menšej ploche
    if (
      !clusterPasses({ cells: members.length, areaKm2: area0, strongCells, level: maxLvl0 }, opts)
    )
      return;

    for (const p of inside) {
      const prev = okresTally.get(p.okres) ?? { maxLevel: 0, cells: 0 };
      okresTally.set(p.okres, {
        maxLevel: Math.max(prev.maxLevel, Math.min(p.level, maxLvl0)),
        cells: prev.cells + 1,
      });
    }
    wetInSk += inside.length;

    const latlons = inside.map((p): [number, number] => [p.lat, p.lon]);
    const coreLatLons =
      maxLvl0 === 2
        ? inside.filter((p) => p.level === 2).map((p): [number, number] => [p.lat, p.lon])
        : [];
    const centerLat = latlons.reduce((s, p) => s + p[0], 0) / latlons.length;
    const centerLon = latlons.reduce((s, p) => s + p[1], 0) / latlons.length;
    const size = cellSizeKm(centerLat);
    const maxLevel = maxLvl0;

    const tally = new Map<string, number>();
    for (const p of inside) tally.set(p.okres, (tally.get(p.okres) ?? 0) + 1);
    const okresy = [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
    const label =
      okresy.length > 2
        ? `${okresy.slice(0, 2).join(" / ")} +${okresy.length - 2}`
        : okresy.join(" / ");

    cells.push({
      id: `precip-${start}-${inside.length}`,
      center: [centerLat, centerLon],
      hull: hullOf(latlons),
      coreHull: coreLatLons.length >= 4 ? hullOf(coreLatLons, 1) : [],
      maxLevel,
      areaKm2: Math.round(inside.length * size.w * size.h),
      bearing: null,
      okresy,
      label: label || "neurčená oblasť",
      points: latlons,
      pixels: inside.map((p) => ({ idx: p.idx, level: Math.min(p.level, maxLvl0) })),
      corePoints: coreLatLons,
      cellDeg: {
        lat: size.h / KM_PER_DEG_LAT,
        lon: size.w / (KM_PER_DEG_LAT * Math.cos((centerLat * Math.PI) / 180)),
      },
    });
  });

  // hrubý odhad pokrytia: koľko mriežkových buniek nad SR je mokrých
  for (let idx = 0; idx < levels.length; idx += 7) {
    const cx = idx % cols;
    const cy = (idx - cx) / cols;
    if (resolveOkres(grid.latOf(cy), grid.lonOf(cx))) totalInSk += 7;
  }

  const okresy: OkresPrecip[] = [...okresTally.entries()]
    .map(([name, v]) => ({ name, maxLevel: v.maxLevel as PrecipLevel, cells: v.cells }))
    .sort((a, b) => b.maxLevel - a.maxLevel || b.cells - a.cells);

  return {
    cells: cells.sort((a, b) => b.maxLevel - a.maxLevel || b.areaKm2 - a.areaKm2),
    okresy,
    coveragePct: totalInSk ? Math.min(100, Math.round((wetInSk / totalInSk) * 100)) : 0,
  };
}
