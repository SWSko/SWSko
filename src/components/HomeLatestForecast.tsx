import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CloudSun } from "lucide-react";
import { getLatestForecast } from "@/lib/forecasts.functions";

/** Staršia predpoveď už na úvod nepatrí. */
const MAX_AGE_MS = 48 * 3600_000;

/** Najnovšia predpoveď tímu SWS: nadpis, krátky úryvok a odkaz na celý text. */
export default function HomeLatestForecast({
  className = "mx-auto mb-4 w-full max-w-7xl px-4 sm:px-6",
}: {
  className?: string;
}) {
  const fetchLatest = useServerFn(getLatestForecast);
  const { data } = useQuery({
    queryKey: ["latest-forecast"],
    queryFn: () => fetchLatest(),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  if (!data || Date.now() - Date.parse(data.published_at) > MAX_AGE_MS) return null;
  return (
    <section aria-label="Najnovšia predpoveď SWS" className={className}>
      <Link
        to="/predpovede/$id"
        params={{ id: data.id }}
        className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
      >
        <CloudSun className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{data.title}</span>
          <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">
            {data.excerpt}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 self-center text-xs font-medium text-primary">
          <span className="hidden sm:inline">Celá predpoveď</span>
          <ArrowRight className="h-4 w-4" aria-hidden />
        </span>
      </Link>
    </section>
  );
}
