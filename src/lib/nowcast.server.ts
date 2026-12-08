import { setResponseHeader } from "@tanstack/react-start/server";
import { edgeCached } from "@/lib/server-cache";
import { findDistrict } from "@/lib/district-lookup";
import { fetchNowcast, type Nowcast } from "@/lib/nowcast.data";
import type { CountryCode } from "@/lib/countries";

/** Kľúč cache po 5 minútach — nowcast sa mení rýchlo. */
function slotKey(now = new Date()): string {
  return String(Math.floor(now.getTime() / (5 * 60_000)));
}

export async function loadNowcast(okres: string, country: CountryCode = "SK"): Promise<Nowcast> {
  setResponseHeader("Cache-Control", "public, max-age=180, s-maxage=300");
  const center = findDistrict(country, okres);
  if (!center) throw new Error("Okres sa nenašiel.");

  return edgeCached(
    `nowcast:${country}:${center.name}:${slotKey()}`,
    5 * 60_000,
    () => fetchNowcast(center),
    { onSource: (source) => setResponseHeader("X-SWS-Cache", source) },
  );
}
