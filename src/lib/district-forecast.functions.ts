import { createServerFn } from "@tanstack/react-start";
import { loadDistrictForecast } from "@/lib/district-forecast.server";
import type { DistrictForecast } from "@/lib/district-forecast.types";

export const getDistrictForecast = createServerFn({ method: "GET" })
  .inputValidator((input: { okres: string }) => {
    const okres = String(input?.okres ?? "").trim();
    if (!okres || okres.length > 80) throw new Error("Neplatný okres.");
    return { okres };
  })
  .handler(async ({ data }): Promise<DistrictForecast> => {
    return loadDistrictForecast(data.okres);
  });
