import { setResponseHeader } from "@tanstack/react-start/server";
import { edgeCached } from "@/lib/server-cache";
import { findDistrict } from "@/lib/district-lookup";
import { fetchDistrictForecast } from "@/lib/district-forecast.data";
import type { DistrictForecast } from "@/lib/district-forecast.types";
import type { CountryCode } from "@/lib/countries";

function slotKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}-${Math.floor(Number(get("hour")) / 8)}`;
}

export async function loadDistrictForecast(
  okres: string,
  country: CountryCode = "SK",
): Promise<DistrictForecast> {
  setResponseHeader("Cache-Control", "public, max-age=1800, s-maxage=7200");
  const center = findDistrict(country, okres);
  if (!center) throw new Error("Okres sa nenašiel.");

  return edgeCached(
    `district-forecast:${country}:${center.name}:${slotKey()}`,
    8 * 60 * 60_000,
    () => fetchDistrictForecast(center),
    { onSource: (source) => setResponseHeader("X-SWS-Cache", source) },
  );
}
