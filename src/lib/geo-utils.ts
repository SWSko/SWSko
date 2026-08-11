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

/**
 * Jednotný vzhľad podkladovej mapy okresov pre všetky mapy
 * (Blesky, Zrážky, Vietor, Historické záznamy) — nech je dizajn súmerný.
 */
export const DISTRICT_BASE_STYLE = {
  color: "rgba(255,255,255,0.35)",
  weight: 1,
  fillColor: "#334155",
  fillOpacity: 0.45,
} as const;
