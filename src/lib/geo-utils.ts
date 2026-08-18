/**
 * Zdieľané geometrické pomôcky pre mapy (bod v polygóne nad GeoJSON okresmi).
 */
import type { Feature, Polygon as GeoPolygon, MultiPolygon } from "geojson";

function ringContains(ring: number[][], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonContains(coords: number[][][], lon: number, lat: number): boolean {
  if (!coords.length) return false;
  if (!ringContains(coords[0], lon, lat)) return false;
  for (let i = 1; i < coords.length; i++) {
    if (ringContains(coords[i], lon, lat)) return false; // diera
  }
  return true;
}

export function featureContains(feature: Feature, lon: number, lat: number): boolean {
  const geom = feature.geometry as GeoPolygon | MultiPolygon | undefined;
  if (!geom) return false;
  if (geom.type === "Polygon") return polygonContains(geom.coordinates as number[][][], lon, lat);
  if (geom.type === "MultiPolygon") {
    return (geom.coordinates as number[][][][]).some((poly) => polygonContains(poly, lon, lat));
  }
  return false;
}

const KM_PER_DEG_LAT = 111.32;

/** Vzdialenosť bodu od úsečky v km (lokálna rovinná aproximácia). */
function segDistKm(
  lon: number,
  lat: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const kx = KM_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
  const px = (lon - ax) * kx;
  const py = (lat - ay) * KM_PER_DEG_LAT;
  const vx = (bx - ax) * kx;
  const vy = (by - ay) * KM_PER_DEG_LAT;
  const len2 = vx * vx + vy * vy;
  const t = len2 ? Math.max(0, Math.min(1, (px * vx + py * vy) / len2)) : 0;
  return Math.hypot(px - vx * t, py - vy * t);
}

function ringsOf(feature: Feature): number[][][] {
  const geom = feature.geometry as GeoPolygon | MultiPolygon | undefined;
  if (!geom) return [];
  if (geom.type === "Polygon") return geom.coordinates as number[][][];
  if (geom.type === "MultiPolygon") return (geom.coordinates as number[][][][]).flat();
  return [];
}

/**
 * Je bod nad územím (v niektorom z polygónov) alebo najviac `maxKm` od jeho hranice?
 * Slúži na odfiltrovanie javov ďaleko za hranicami SR.
 */
export function isNearFeatures(
  features: Feature[],
  lat: number,
  lon: number,
  maxKm = 15,
): boolean {
  const dLat = maxKm / KM_PER_DEG_LAT;
  const dLon = maxKm / (KM_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180) || 1);
  for (const f of features) {
    if (featureContains(f, lon, lat)) return true;
    for (const ring of ringsOf(f)) {
      // rýchly predfilter podľa obálky prstenca
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const [x, y] of ring) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      if (lon < minX - dLon || lon > maxX + dLon || lat < minY - dLat || lat > maxY + dLat) continue;
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1];
        const b = ring[i];
        if (segDistKm(lon, lat, a[0], a[1], b[0], b[1]) <= maxKm) return true;
      }
    }
  }
  return false;
}

/**
 * Jednotný vzhľad podkladovej mapy okresov pre všetky mapy
 * (Blesky, Zrážky, Vietor, Historické záznamy) — nech je dizajn súmerný.
 */
export const DISTRICT_BASE_STYLE = {
  color: "var(--district-stroke)",
  weight: 1,
  fillColor: "var(--district-fill)",
  fillOpacity: 0.45,
} as const;
