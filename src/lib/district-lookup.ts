import type { CountryCode } from "@/lib/countries";
import { DISTRICT_CENTERS, districtCenter, type DistrictCenter } from "@/lib/district-centers";
import { CZ_DISTRICT_CENTERS, czDistrictCenter } from "@/lib/cz-districts";

/** Zoznam okresov pre zvolenú krajinu (synchrónne, klientsky bezpečné). */
export function districtList(country: CountryCode): DistrictCenter[] {
  return country === "CZ" ? CZ_DISTRICT_CENTERS : DISTRICT_CENTERS;
}

/** Nájde stred okresu v danej krajine. */
export function findDistrict(
  country: CountryCode,
  name: string,
): DistrictCenter | undefined {
  return country === "CZ" ? czDistrictCenter(name) : districtCenter(name);
}
