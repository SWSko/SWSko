import { useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { getSkObservations } from "@/lib/observations.functions";
import { getTempTrends } from "@/lib/temp-trend.functions";
import { useFavoriteStations } from "@/hooks/useFavoriteStations";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import StationDetailCard from "@/components/StationDetailCard";

/** Obľúbené meteostanice prihláseného používateľa na úvodnej obrazovke. */
export default function HomeFavoriteStations() {
  const { isAuthed } = useCurrentUser();
  const { favorites, toggle } = useFavoriteStations();
  const fetchObs = useServerFn(getSkObservations);
  const fetchTrends = useServerFn(getTempTrends);

  const { data } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    enabled: isAuthed && favorites.length > 0,
    refetchInterval: 10 * 60_000,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const rows = useMemo(
    () => (data ?? []).filter((r) => favorites.includes(r.id)),
    [data, favorites],
  );

  const ids = useMemo(() => rows.map((r) => r.id).slice(0, 12), [rows]);

  const { data: trends } = useQuery({
    queryKey: ["temp-trends", ids],
    queryFn: () => fetchTrends({ data: { stationIds: ids } }),
    enabled: ids.length > 0,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (!isAuthed || favorites.length === 0 || rows.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Moje obľúbené stanice</h2>
        <Link to="/pocasie" className="text-xs text-primary hover:underline">
          Všetky stanice
        </Link>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((r) => (
          <StationDetailCard
            key={r.id}
            r={r}
            trend={trends?.[r.id] ?? null}
            onToggle={() => toggle(r.id)}
          />
        ))}
      </div>
    </section>
  );
}
