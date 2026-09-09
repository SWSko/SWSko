import type { CountryCode } from "@/lib/countries";
import { DISTRICT_CENTERS, districtCenter, type DistrictCenter } from "@/lib/district-centers";
import { CZ_DISTRICT_CENTERS, czDistrictCenter } from "@/lib/cz-districts";
import { AT_DISTRICT_CENTERS, atDistrictCenter } from "@/lib/at-districts";

/** Zoznam okresov pre zvolenú krajinu (synchrónne, klientsky bezpečné). */
export function districtList(country: CountryCode): DistrictCenter[] {
  if (country === "CZ") return CZ_DISTRICT_CENTERS;
  if (country === "AT") return AT_DISTRICT_CENTERS;
  return DISTRICT_CENTERS;
}

/** Nájde stred okresu v danej krajine. */
export function findDistrict(
  country: CountryCode,
  name: string,
): DistrictCenter | undefined {
  if (country === "CZ") return czDistrictCenter(name);
  if (country === "AT") return atDistrictCenter(name);
  return districtCenter(name);
}
