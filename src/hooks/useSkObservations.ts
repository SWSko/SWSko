import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getSkObservations } from "@/lib/observations.functions";

/** Aktuálne merania staníc SR (zdieľaný dopyt s mapou teplôt). */
export function useSkObservations() {
  const fetchObs = useServerFn(getSkObservations);
  return useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    refetchInterval: 10 * 60_000,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
}
