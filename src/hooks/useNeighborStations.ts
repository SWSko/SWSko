import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getCzStations } from "@/lib/cz-stations.functions";
import { getAtStations } from "@/lib/at-stations.functions";
import { getPlStations } from "@/lib/pl-stations.functions";
import { getHuStations } from "@/lib/hu-stations.functions";
import { inRegion } from "@/lib/map-area";
import type { StationReading } from "@/lib/station-types";

/** Stanice susedných krajín (CZ, AT, PL, HU) vo výreze „Slovensko a okolie“; načíta sa len keď treba. */
export function useNeighborStations(enabled: boolean): StationReading[] {
  const fetchCz = useServerFn(getCzStations);
  const fetchAt = useServerFn(getAtStations);
  const fetchPl = useServerFn(getPlStations);
  const fetchHu = useServerFn(getHuStations);
  const { data } = useQuery({
    queryKey: ["neighbor-stations"],
    enabled,
    queryFn: async () => {
      const all = await Promise.allSettled([fetchCz(), fetchAt(), fetchPl(), fetchHu()]);
      return all.flatMap((r) => (r.status === "fulfilled" ? (r.value.stations as StationReading[]) : []));
    },
    refetchInterval: enabled ? 10 * 60_000 : false,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  if (!enabled || !data) return [];
  return data.filter((s) => typeof s.lat === "number" && typeof s.lon === "number" && inRegion(s.lat, s.lon));
}
