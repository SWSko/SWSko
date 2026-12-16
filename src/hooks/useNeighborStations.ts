import { useServerFn } from "@tanstack/react-start";
import { useQueries } from "@tanstack/react-query";
import { getCzStations } from "@/lib/cz-stations.functions";
import { getAtStations } from "@/lib/at-stations.functions";
import { getPlStations } from "@/lib/pl-stations.functions";
import { getHuStations } from "@/lib/hu-stations.functions";
import { inRegion } from "@/lib/map-area";
import type { StationReading } from "@/lib/station-types";

/**
 * Stanice susedných krajín (CZ, AT, PL, HU) vo výreze „Slovensko a okolie“; načíta sa len keď treba.
 * Každá krajina sa načítava zvlášť, aby pomalší zdroj nezdržal ostatné.
 */
export function useNeighborStations(enabled: boolean): StationReading[] {
  const fetchers = {
    CZ: useServerFn(getCzStations),
    AT: useServerFn(getAtStations),
    PL: useServerFn(getPlStations),
    HU: useServerFn(getHuStations),
  };
  const stations = useQueries({
    queries: (Object.keys(fetchers) as (keyof typeof fetchers)[]).map((c) => ({
      // rovnaký kľúč ako mapa vetra danej krajiny – zdieľaná cache
      queryKey: ["wind-stations", c],
      enabled,
      queryFn: () => fetchers[c](),
      refetchInterval: enabled ? 10 * 60_000 : (false as const),
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
    })),
    // combine je memoizovaný – nové pole len keď prídu nové dáta
    combine: (results) =>
      results
        // modelový odhad pri výpadku zdroja medzi merania nepatrí
        .flatMap(
          (r) =>
            (r.data && "estimated" in r.data && r.data.estimated
              ? []
              : (r.data?.stations ?? [])) as StationReading[],
        )
        .filter(
          (s) => typeof s.lat === "number" && typeof s.lon === "number" && inRegion(s.lat, s.lon),
        ),
  });
  return enabled ? stations : EMPTY;
}

const EMPTY: StationReading[] = [];
