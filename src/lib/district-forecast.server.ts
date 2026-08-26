import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import { districtCenter } from "@/lib/district-centers";
import { fetchDistrictForecast } from "@/lib/district-forecast.data";
import type { DistrictForecast } from "@/lib/district-forecast.types";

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

export async function loadDistrictForecast(okres: string): Promise<DistrictForecast> {
  setResponseHeader("Cache-Control", "public, max-age=1800, s-maxage=7200");
  const center = districtCenter(okres);
  if (!center) throw new Error("Okres sa nenašiel.");

  return cached(`district-forecast:${center.name}:${slotKey()}`, 8 * 60 * 60_000, () =>
    fetchDistrictForecast(center),
  );
}