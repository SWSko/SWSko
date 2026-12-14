import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  getStationPressureTrends,
  getStationTrends,
  type StationTrends,
} from "@/lib/station-trends.functions";

/** Zmena teploty za poslednú hodinu pre všetky stanice (zdieľaný dopyt). */
export function useStationTrends(): StationTrends {
  const fetchTrends = useServerFn(getStationTrends);
  const { data } = useQuery({
    queryKey: ["station-trends"],
    queryFn: () => fetchTrends(),
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  return data ?? {};
}

/** Tlaková bilancia: zmena tlaku za poslednú hodinu pre všetky stanice (hPa). */
export function useStationPressureTrends(): { data: StationTrends; isPending: boolean } {
  const fetchTrends = useServerFn(getStationPressureTrends);
  const { data, isPending } = useQuery({
    queryKey: ["station-pressure-trends"],
    queryFn: () => fetchTrends(),
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  return { data: data ?? {}, isPending };
}
