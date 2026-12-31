/** Vyhodnotenie zrážok v okrese z buniek radaru (stránka Zrážky). */
import type { Feature } from "geojson";

/**
 * Odrazivosť, od ktorej mapa ukazuje zrážky. Porovnanie so zrážkomermi SHMÚ (31. 12. 2026,
 * 1 776 polhodín): 25 dBZ zachytilo 27 % zrážok, 15 dBZ 74 % pri 17 % planých.
 */
export const MAP_DBZ_MIN = 15;
/** Od tejto hodnoty sú zrážky výdatné (precip-scale.ts). */
const HEAVY_DBZ = 35;
/**
 * Búrkové jadro nemusí pokrývať veľkú časť okresu. Nižšia hranica nestačí: na hrebeňoch
 * (Nízke Tatry, Poloniny) má radar stále tie isté izolované body s 35–44 dBZ.
 */
const CORE_DBZ = 45;
const CORE_CELLS = 5;
/** 60. percentil buniek: oproti zrážkomerom (511 meraní) bez skreslenia, v 5–6 % silnejšia kategória. */
const TYPICAL_FROM_TOP = 0.4;
/** Aspoň taká časť okresu musí mať zrážky; okrajový pás zafarbenie celého okresu neospravedlňuje. */
const MIN_SHARE = 0.15;

/** Intenzita okresu z odrazivosti jeho mokrých buniek: typická hodnota alebo výrazné jadro. */
export function districtPeak(dbz: number[]): number {
  const list = [...dbz].sort((a, b) => b - a);
  if (!list.length) return 0;
  const typical = Math.max(MAP_DBZ_MIN, list[Math.floor((list.length - 1) * TYPICAL_FROM_TOP)]!);
  const core = list[CORE_CELLS - 1] ?? 0;
  return core >= CORE_DBZ ? Math.max(core, typical) : typical;
}

export const districtIsWet = (cells: number, cellKm2: number, areaKm2: number, peak: number) =>
  peak >= HEAVY_DBZ || cells * cellKm2 >= areaKm2 * MIN_SHARE;

/** Približná plocha okresu v km² (na podiel zasiahnutého územia stačí). */
export function featureAreaKm2(feature: Feature): number {
  const g = feature.geometry;
  const polygons =
    g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : [];
  const ringArea = (ring: number[][]) => {
    let sum = 0;
    const k = Math.cos(((ring[0]?.[1] ?? 0) * Math.PI) / 180) * 111.32 * 110.57;
    for (let i = 1; i < ring.length; i++)
      sum += ring[i - 1]![0]! * ring[i]![1]! - ring[i]![0]! * ring[i - 1]![1]!;
    return Math.abs(sum / 2) * k;
  };
  return polygons.reduce(
    (total, rings) =>
      total + rings.reduce((a, ring, i) => a + (i ? -ringArea(ring) : ringArea(ring)), 0),
    0,
  );
}
