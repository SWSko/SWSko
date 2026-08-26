import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { districtCenter } from "@/lib/district-centers";
import { fetchHourlyForecast } from "@/lib/hourly-forecast.data";
import type { HourlyForecast } from "@/lib/hourly-forecast.types";

/** Kľúč cache po 15 minútach — hodinová predpoveď sa častejšie nemení. */
function slotKey(now = new Date()): string {
  return String(Math.floor(now.getTime() / (15 * 60_000)));
}

export async function loadHourlyForecast(okres: string): Promise<HourlyForecast> {
  setResponseHeader("Cache-Control", "public, max-age=600, s-maxage=900");
  const center = districtCenter(okres);
  if (!center) throw new Error("Okres sa nenašiel.");

  return cached(`hourly-forecast:${center.name}:${slotKey()}`, 15 * 60_000, () =>
    fetchHourlyForecast(center),
  );
}
