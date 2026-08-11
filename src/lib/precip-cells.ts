/**
 * Zhlukovanie radarovej mriežky do súvislých „zrážkových buniek“
 * a ich priradenie k okresom.
 */
import { cellSizeKm, type PrecipGrid, type PrecipLevel } from "@/lib/precip-field";

const KM_PER_DEG_LAT = 111.32;
const BUFFER_KM = 2;
/** minimálny počet buniek mriežky nad SR, aby sme oblasť zobrazili */
const MIN_CELLS = 30;
/** minimálna plocha oblasti (km²) – menšie sú spravidla radarový šum */
const MIN_AREA_KM2 = 200;
/** slabé zrážky (úroveň 1) zobrazíme až od podstatne väčšej plochy */
const MIN_AREA_WEAK_KM2 = 700;
/** mierne zrážky (úroveň 2) tiež potrebujú väčšiu súvislú plochu */
const MIN_AREA_LIGHT_KM2 = 350;

export type PrecipCell = {
  id: string;
  center: [number, number];
  /** obrys oblasti so zrážkami */
  hull: [number, number][];
  /** obrys jadra (silné zrážky), ak existuje */
  coreHull: [number, number][];
  maxLevel: PrecipLevel;
  areaKm2: number;
  bearing: number | null;
  okresy: string[];
  label: string;
  points: [number, number][];
};

function kmPerDegLon(lat: number): number {
  return KM_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
}

function convexHull(points: [number, number][]): [number, number][] {
  if (points.length < 3) return points;
  const pts = [...points].sort((p, q) => (p[0] === q[0] ? p[1] - q[1] : p[0] - q[0]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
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
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/** Konvexný obal zo zoznamu [lat, lon] bodov s malou rezervou. */
function hullOf(latlons: [number, number][], buffer = BUFFER_KM): [number, number][] {
  if (latlons.length < 3) return [];
  const lat0 = latlons.reduce((s, p) => s + p[0], 0) / latlons.length;
  const lon0 = latlons.reduce((s, p) => s + p[1], 0) / latlons.length;
  const kx = kmPerDegLon(lat0);
  const planar = latlons.map(
    ([lat, lon]): [number, number] => [(lon - lon0) * kx, (lat - lat0) * KM_PER_DEG_LAT],
  );
  const hull = convexHull(planar);
  if (hull.length < 3) return [];
  return hull.map(([x, y]) => {
    const len = Math.hypot(x, y) || 1;
    return [lat0 + (y + (y / len) * buffer) / KM_PER_DEG_LAT, lon0 + (x + (x / len) * buffer) / kx];
  });
}

export type OkresPrecip = { name: string; maxLevel: PrecipLevel; cells: number };

/**
 * Koľko mriežkových buniek danej (alebo vyššej) intenzity musí oblasť obsahovať,
 * aby sme ju takto označili. Bráni tomu, aby pár pixelov jadra spravilo
 * z bežného dažďa „prívalový dážď“.
 */
const LEVEL_MIN_CELLS: Record<number, number> = { 1: 1, 2: 2, 3: 4, 4: 10, 5: 25 };

/** Reprezentatívna intenzita oblasti — najvyššia dostatočne zastúpená úroveň. */
function robustLevel(levels: number[]): PrecipLevel {
  for (let lvl = 5; lvl >= 2; lvl--) {
    const n = levels.reduce((s, v) => s + (v >= lvl ? 1 : 0), 0);
    if (n >= LEVEL_MIN_CELLS[lvl]) return lvl as PrecipLevel;
  }
  return 1;
}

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
): PrecipAnalysis {
  const { cols, rows } = grid;
  // erózia: bunku považujeme za mokrú len ak má aspoň 4 mokrých susedov z 8
  const raw = grid.levels;
  const levels = new Uint8Array(raw.length);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (!raw[i]) continue;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          if (raw[ny * cols + nx]) n++;
        }
      }
      if (n >= 5) levels[i] = raw[i];
    }
  }
  const seen = new Uint8Array(cols * rows);
  const cells: PrecipCell[] = [];
  const okresTally = new Map<string, { maxLevel: number; cells: number }>();
  let wetInSk = 0;
  let totalInSk = 0;

  const stack: number[] = [];
  for (let start = 0; start < levels.length; start++) {
    if (seen[start]) continue;
    if (!levels[start]) {
      seen[start] = 1;
      continue;
    }
    // flood fill (8-okolie)
    seen[start] = 1;
    stack.length = 0;
    stack.push(start);
    const members: number[] = [];
    while (stack.length) {
      const idx = stack.pop() as number;
      members.push(idx);
      const cx = idx % cols;
      const cy = (idx - cx) / cols;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const ni = ny * cols + nx;
          if (seen[ni] || !levels[ni]) continue;
          seen[ni] = 1;
          stack.push(ni);
        }
      }
    }

    // len body nad územím SR (podľa okresov)
    const inside: { lat: number; lon: number; level: number; okres: string }[] = [];
    for (const idx of members) {
      const cx = idx % cols;
      const cy = (idx - cx) / cols;
      const lat = grid.latOf(cy);
      const lon = grid.lonOf(cx);
      const okres = resolveOkres(lat, lon);
      if (!okres) continue;
      inside.push({ lat, lon, level: levels[idx], okres });
    }
    if (inside.length < MIN_CELLS) continue;

    const latlons0 = inside.map((p): [number, number] => [p.lat, p.lon]);
    const cLat = latlons0.reduce((s, p) => s + p[0], 0) / latlons0.length;
    const size0 = cellSizeKm(cLat);
    const area0 = inside.length * size0.w * size0.h;
    const maxLvl0 = robustLevel(inside.map((p) => p.level));
    // odfiltruj drobné plôšky a osamotené slabé echo (radarový šum)
    if (area0 < MIN_AREA_KM2) continue;
    if (maxLvl0 <= 1 && area0 < MIN_AREA_WEAK_KM2) continue;
    if (maxLvl0 === 2 && area0 < MIN_AREA_LIGHT_KM2) continue;

    for (const p of inside) {
      const prev = okresTally.get(p.okres) ?? { maxLevel: 0, cells: 0 };
      okresTally.set(p.okres, {
        maxLevel: Math.max(prev.maxLevel, Math.min(p.level, maxLvl0)),
        cells: prev.cells + 1,
      });
    }
    wetInSk += inside.length;

    const latlons = inside.map((p): [number, number] => [p.lat, p.lon]);
    const core =
      maxLvl0 >= 4
        ? inside.filter((p) => p.level >= 4).map((p): [number, number] => [p.lat, p.lon])
        : [];
    const centerLat = latlons.reduce((s, p) => s + p[0], 0) / latlons.length;
    const centerLon = latlons.reduce((s, p) => s + p[1], 0) / latlons.length;
    const size = cellSizeKm(centerLat);
    const maxLevel = maxLvl0;

    const tally = new Map<string, number>();
    for (const p of inside) tally.set(p.okres, (tally.get(p.okres) ?? 0) + 1);
    const okresy = [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
    const label =
      okresy.length > 2 ? `${okresy.slice(0, 2).join(" / ")} +${okresy.length - 2}` : okresy.join(" / ");

    cells.push({
      id: `precip-${start}-${inside.length}`,
      center: [centerLat, centerLon],
      hull: hullOf(latlons),
      coreHull: core.length >= 4 ? hullOf(core, 1) : [],
      maxLevel,
      areaKm2: Math.round(inside.length * size.w * size.h),
      bearing: null,
      okresy,
      label: label || "neurčená oblasť",
      points: latlons,
    });
  }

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
