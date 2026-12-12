import type { CountryCode } from "@/lib/countries";
import type { DistrictCenter } from "@/lib/district-centers";
import { districtList, forecastPoint } from "@/lib/district-lookup";

/** Text bez diakritiky a veľkých písmen – „Piestany“ nájde „Piešťany“. */
export function foldText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Okresy zodpovedajúce hľadaniu: najprv tie, čo hľadaným textom začínajú. */
export function filterDistricts(list: DistrictCenter[], query: string): DistrictCenter[] {
  const q = foldText(query);
  if (!q) return list;
  const starts: DistrictCenter[] = [];
  const contains: DistrictCenter[] = [];
  for (const d of list) {
    const name = foldText(d.name);
    if (name.startsWith(q) || name.split(/[\s-]+/).some((w) => w.startsWith(q))) starts.push(d);
    else if (name.includes(q)) contains.push(d);
  }
  return [...starts, ...contains];
}

function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Okres, ktorého predpovedný bod je k polohe najbližšie, a vzdialenosť v km. */
export function nearestDistrict(
  country: CountryCode,
  lat: number,
  lon: number,
): { name: string; km: number } | null {
  let best: { name: string; km: number } | null = null;
  for (const d of districtList(country)) {
    const p = forecastPoint(country, d.name) ?? d;
    const dist = km(lat, lon, p.lat, p.lon);
    if (!best || dist < best.km) best = { name: d.name, km: dist };
  }
  return best;
}
