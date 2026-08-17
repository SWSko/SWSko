/**
 * Spoločná logika pre mapu zrážok aj serverovú detekciu:
 * erózia šumu, hľadanie súvislých zhlukov a plošné prahy.
 * Vďaka tomu platí: čo je na mape, to je aj v hláseniach.
 */

/** bunka platí, len ak má aspoň toľko mokrých susedov z 8 */
export const ERODE_MIN_NEIGHBORS = 6;
/** jadrá silného dažďa sú malé a ostré – stačí im menej susedov */
export const ERODE_MIN_NEIGHBORS_STRONG = 3;
/** minimálny počet buniek súvislej oblasti, aby sme ju zobrazili */
export const MIN_CELLS = 30;
/** minimálna plocha oblasti (km²) – menšie sú spravidla radarový šum */
export const MIN_AREA_KM2 = 250;
/** silný dážď potrebuje väčšiu súvislú plochu aj jadro */
export const MIN_AREA_STRONG_KM2 = 500;
/** intenzívne jadro prejde aj pri menšej ploche (búrková bunka) */
export const MIN_AREA_INTENSE_KM2 = 80;
/** koľko buniek silného dažďa robí zo zhluku „intenzívne jadro“ */
export const INTENSE_CORE_CELLS = 8;
/** koľko buniek danej intenzity musí oblasť obsahovať */
export const LEVEL_MIN_CELLS: Record<number, number> = { 1: 1, 2: 10 };

/** Konfigurovateľné prahy zhlukovania. */
export type PrecipClusterOptions = {
  erodeMinNeighbors?: number;
  minCells?: number;
  minAreaKm2?: number;
  minAreaStrongKm2?: number;
  levelMinCells?: Record<number, number>;
};

export const DEFAULT_CLUSTER_OPTIONS: PrecipClusterOptions = {
  erodeMinNeighbors: ERODE_MIN_NEIGHBORS,
  minCells: MIN_CELLS,
  minAreaKm2: MIN_AREA_KM2,
  minAreaStrongKm2: MIN_AREA_STRONG_KM2,
  levelMinCells: LEVEL_MIN_CELLS,
};

/**
 * Rozhodne, či zhluk prejde plošnými prahmi.
 * Malá, ale intenzívna búrková bunka prejde vďaka výnimke pre jadro.
 */
export function clusterPasses(
  args: { cells: number; areaKm2: number; strongCells: number; level: 1 | 2 },
  opts: PrecipClusterOptions = DEFAULT_CLUSTER_OPTIONS,
): boolean {
  const intense = args.strongCells >= INTENSE_CORE_CELLS;
  if (intense) return args.areaKm2 >= MIN_AREA_INTENSE_KM2;
  if (args.cells < (opts.minCells ?? 0)) return false;
  if (args.areaKm2 < (opts.minAreaKm2 ?? 0)) return false;
  if (args.level === 2 && args.areaKm2 < (opts.minAreaStrongKm2 ?? 0)) return false;
  return true;
}

/**
 * Tolerantná kontrola persistencie: echo platí, ak bolo v predošlom snímku
 * na tom istom mieste alebo v jeho okolí (bunka sa medzi snímkami posúva).
 */
export function applyPersistence(
  current: Uint8Array,
  previous: Uint8Array,
  cols: number,
  rows: number,
  radius = 2,
): Uint8Array {
  const out = new Uint8Array(current);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (!out[i]) continue;
      let near = false;
      for (let dy = -radius; dy <= radius && !near; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          if (previous[ny * cols + nx]) {
            near = true;
            break;
          }
        }
      }
      if (!near) out[i] = 0;
    }
  }
  return out;
}

/** Odstráni osamotené echo – ponechá bunku len s dostatkom mokrých susedov. */
export function erodeLevels(
  raw: Uint8Array,
  cols: number,
  rows: number,
  minNeighbors = ERODE_MIN_NEIGHBORS,
): Uint8Array {
  const out = new Uint8Array(raw.length);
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
      const need = raw[i] >= 2 ? Math.min(minNeighbors, ERODE_MIN_NEIGHBORS_STRONG) : minNeighbors;
      if (n >= need) out[i] = raw[i];
    }
  }
  return out;
}

/** Reprezentatívna intenzita oblasti — 2 len ak má dostatok silných buniek. */
export function robustLevel(
  levels: number[],
  levelMinCells: Record<number, number> = LEVEL_MIN_CELLS,
): 1 | 2 {
  const n2 = levels.reduce((s, v) => s + (v === 2 ? 1 : 0), 0);
  return n2 >= levelMinCells[2] ? 2 : 1;
}

/**
 * Prejde všetky súvislé zhluky (8-okolie) erodovanej mriežky
 * a pre každý zavolá `visit` so zoznamom indexov buniek.
 */
export function forEachCluster(
  levels: Uint8Array,
  cols: number,
  rows: number,
  visit: (members: number[], startIndex: number) => void,
): void {
  const seen = new Uint8Array(cols * rows);
  const stack: number[] = [];
  for (let start = 0; start < levels.length; start++) {
    if (seen[start]) continue;
    if (!levels[start]) {
      seen[start] = 1;
      continue;
    }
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
    visit(members, start);
  }
}
