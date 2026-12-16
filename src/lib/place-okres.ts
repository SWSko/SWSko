import type { CountryCode } from "@/lib/countries";
import { districtList } from "@/lib/district-lookup";
import { normalizeOkres } from "@/lib/okres-neighbors";

/**
 * Okres miesta v tvare, aký používajú upozornenia (stanice, blesky, hlásenia).
 * Vyhľadávanie obcí v zahraničí (Open-Meteo) vracia vlastné názvy – napr.
 * „Město Brno“, „Politischer Bezirk Mödling“, „Powiat tatrzański“ – ktoré sa
 * s našimi okresmi nezhodujú; preto okres určujeme podľa súradníc.
 */
export type DistrictShape = {
  properties?: { name?: string };
  geometry?: { type: string; coordinates: unknown } | null;
};

/** Kanonický názov okresu krajiny, ak `okres` zodpovedá niektorému z nich (bez ohľadu na diakritiku a medzery pri pomlčke). */
export function canonicalOkres(
  country: CountryCode,
  okres: string | null | undefined,
): string | null {
  if (!okres) return null;
  const key = normalizeOkres(okres);
  return districtList(country).find((d) => normalizeOkres(d.name) === key)?.name ?? null;
}

function ringContains(ring: number[][], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi! > lat !== yj! > lat && lon < ((xj! - xi!) * (lat - yi!)) / (yj! - yi!) + xi!)
      inside = !inside;
  }
  return inside;
}

function shapeContains(geometry: DistrictShape["geometry"], lon: number, lat: number): boolean {
  if (!geometry) return false;
  const polys = (
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates
  ) as number[][][][];
  return polys.some(
    (poly) =>
      !!poly[0] &&
      ringContains(poly[0], lon, lat) &&
      !poly.slice(1).some((hole) => ringContains(hole, lon, lat)),
  );
}

/** Okres v bode: podľa hraníc okresov (ak sú k dispozícii), inak najbližší stred okresu. */
export function okresAtPoint(
  country: CountryCode,
  lat: number,
  lon: number,
  shapes?: DistrictShape[] | null,
): string | null {
  for (const f of shapes ?? []) {
    if (shapeContains(f.geometry, lon, lat)) {
      const name = canonicalOkres(country, f.properties?.name);
      if (name) return name;
    }
  }
  let best: string | null = null;
  let bestD = Infinity;
  const k = Math.cos((lat * Math.PI) / 180);
  for (const d of districtList(country)) {
    const dist = (d.lat - lat) ** 2 + ((d.lon - lon) * k) ** 2;
    if (dist < bestD) {
      bestD = dist;
      best = d.name;
    }
  }
  return best;
}
