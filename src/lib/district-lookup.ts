import type { CountryCode } from "@/lib/countries";
import { DISTRICT_CENTERS, districtCenter, type DistrictCenter } from "@/lib/district-centers";
import { CZ_DISTRICT_CENTERS, czDistrictCenter } from "@/lib/cz-districts";
import { AT_DISTRICT_CENTERS, atDistrictCenter } from "@/lib/at-districts";
import { PL_DISTRICT_CENTERS, plDistrictCenter } from "@/lib/pl-districts";
import { HU_DISTRICT_CENTERS, huDistrictCenter } from "@/lib/hu-districts";

/** Zoznam okresov pre zvolenú krajinu (synchrónne, klientsky bezpečné). */
export function districtList(country: CountryCode): DistrictCenter[] {
  if (country === "CZ") return CZ_DISTRICT_CENTERS;
  if (country === "AT") return AT_DISTRICT_CENTERS;
  if (country === "PL") return PL_DISTRICT_CENTERS;
  if (country === "HU") return HU_DISTRICT_CENTERS;
  return DISTRICT_CENTERS;
}

/** Nájde stred okresu v danej krajine. */
export function findDistrict(country: CountryCode, name: string): DistrictCenter | undefined {
  if (country === "CZ") return czDistrictCenter(name);
  if (country === "AT") return atDistrictCenter(name);
  if (country === "PL") return plDistrictCenter(name);
  if (country === "HU") return huDistrictCenter(name);
  return districtCenter(name);
}

import SK_SEATS from "@/lib/sk-district-seats.json";

const SK_SEAT = new Map(
  (SK_SEATS as DistrictCenter[]).map((d) => [d.name.toLowerCase().replace(/\s*-\s*/g, "-"), d]),
);

/**
 * Bod pre predpoveď okresu: na Slovensku okresné mesto (ťažisko okresu býva v horách,
 * až o 300 m vyššie – minimá a maximá by nesedeli tam, kde ľudia žijú).
 * Mestské okresy Bratislavy a Košíc ostávajú pri ťažisku, len Košice I majú bod v centre (ťažisko je v lesoch).
 */
export function forecastPoint(country: CountryCode, name: string): DistrictCenter | undefined {
  if (country === "SK") {
    const seat = SK_SEAT.get(
      name
        .trim()
        .toLowerCase()
        .replace(/\s*-\s*/g, "-"),
    );
    if (seat) return seat;
  }
  return findDistrict(country, name);
}
