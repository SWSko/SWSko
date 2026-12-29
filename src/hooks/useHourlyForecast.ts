import { useQuery } from "@tanstack/react-query";
import type { CountryCode } from "@/lib/countries";
import { forecastPoint } from "@/lib/district-lookup";
import { fetchHourlyForecast } from "@/lib/hourly-forecast.data";
import type { HourlyForecast } from "@/lib/hourly-forecast.types";

/** Hodinová predpoveď okresu; spoločná pre aktuálny stav aj hodinový graf (jedno stiahnutie). */
export function useHourlyForecast(okres: string, country: CountryCode) {
  return useQuery<HourlyForecast>({
    queryKey: ["hourly-forecast", country, okres],
    // priamo z prehliadača: server zdieľa denný limit Open-Meteo s inými webmi na hostingu
    queryFn: async () => {
      const center = forecastPoint(country, okres);
      if (!center) throw new Error("Okres sa nenašiel.");
      return fetchHourlyForecast(center);
    },
    staleTime: 10 * 60_000,
    retry: 1,
  });
}
