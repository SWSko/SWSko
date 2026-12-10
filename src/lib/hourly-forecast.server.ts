import { setResponseHeader } from "@tanstack/react-start/server";
import { edgeCached } from "@/lib/server-cache";
import { forecastPoint } from "@/lib/district-lookup";
import { fetchHourlyForecast } from "@/lib/hourly-forecast.data";
import type { HourlyForecast } from "@/lib/hourly-forecast.types";
import type { CountryCode } from "@/lib/countries";

/** Kľúč cache po 15 minútach — hodinová predpoveď sa častejšie nemení. */
function slotKey(now = new Date()): string {
  return String(Math.floor(now.getTime() / (15 * 60_000)));
}

export async function loadHourlyForecast(
  okres: string,
  country: CountryCode = "SK",
): Promise<HourlyForecast> {
  setResponseHeader("Cache-Control", "public, max-age=600, s-maxage=900");
  const center = forecastPoint(country, okres);
  if (!center) throw new Error("Okres sa nenašiel.");

  return edgeCached(
    `hourly-forecast:${country}:${center.name}:${slotKey()}`,
    15 * 60_000,
    () => fetchHourlyForecast(center),
    { onSource: (source) => setResponseHeader("X-SWS-Cache", source) },
  );
}
