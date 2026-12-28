import StaleDataNotice from "@/components/StaleDataNotice";
import type { CountryCode } from "@/lib/countries";

/**
 * Prepínač máp je teraz stály pás v hlavičke (MapBar), preto tu ostáva
 * už len upozornenie na staršie dáta — aby sa dva rovnaké riadky nedublovali.
 */
export default function MapTabs({
  country = "SK",
  showAge,
}: { country?: CountryCode; showAge?: boolean } = {}) {
  return country === "SK" ? <StaleDataNotice showAge={showAge} /> : null;
}
