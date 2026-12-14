import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  getNeighborPressureTrends,
  getNeighborTempTrends,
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

/** Tlaková bilancia staníc susedných krajín (kľúč „CZ:<id>“); načíta sa len vo výreze okolia. */
export function useNeighborPressureTrends(enabled: boolean): StationTrends {
  const fetchTrends = useServerFn(getNeighborPressureTrends);
  const { data } = useQuery({
    queryKey: ["neighbor-pressure-trends"],
    queryFn: () => fetchTrends(),
    enabled,
    staleTime: 10 * 60_000,
    refetchInterval: enabled ? 15 * 60_000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  return enabled ? (data ?? EMPTY) : EMPTY;
}

/** Teplotná bilancia staníc susedných krajín (kľúč „CZ:<id>“); len vo výreze okolia. */
export function useNeighborTempTrends(enabled: boolean): StationTrends {
  const fetchTrends = useServerFn(getNeighborTempTrends);
  const { data } = useQuery({
    queryKey: ["neighbor-temp-trends"],
    queryFn: () => fetchTrends(),
    enabled,
    staleTime: 10 * 60_000,
    refetchInterval: enabled ? 15 * 60_000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  return enabled ? (data ?? EMPTY) : EMPTY;
}

const EMPTY: StationTrends = {};
