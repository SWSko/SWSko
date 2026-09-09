import { createServerFn } from "@tanstack/react-start";
import { loadHourlyForecast } from "@/lib/hourly-forecast.server";
import type { HourlyForecast } from "@/lib/hourly-forecast.types";
import { parseCountry } from "@/lib/countries";

export const getHourlyForecast = createServerFn({ method: "GET" })
  .inputValidator((input: { okres: string; country?: string }) => {
    const okres = String(input?.okres ?? "").trim();
    if (!okres || okres.length > 80) throw new Error("Neplatný okres.");
    return { okres, country: parseCountry(input?.country) };
  })
  .handler(async ({ data }): Promise<HourlyForecast> => {
    return loadHourlyForecast(data.okres, data.country);
  });
