import { createServerFn } from "@tanstack/react-start";
import { loadHourlyForecast } from "@/lib/hourly-forecast.server";
import type { HourlyForecast } from "@/lib/hourly-forecast.types";

export const getHourlyForecast = createServerFn({ method: "GET" })
  .inputValidator((input: { okres: string }) => {
    const okres = String(input?.okres ?? "").trim();
    if (!okres || okres.length > 80) throw new Error("Neplatný okres.");
    return { okres };
  })
  .handler(async ({ data }): Promise<HourlyForecast> => {
    return loadHourlyForecast(data.okres);
  });
