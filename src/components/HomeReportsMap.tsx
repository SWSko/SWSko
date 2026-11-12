import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { ClientOnly, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, ArrowRight } from "lucide-react";
import { listReports } from "@/lib/reports.functions";
import { useT } from "@/i18n";
import ReportsLoadNotice from "@/components/ReportsLoadNotice";

const ReportsMap = lazyRetry(() => import("@/components/ReportsMap"));

function MapFallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

/** Mapa aktuálnych hlásení na úvodnej obrazovke. */
export default function HomeReportsMap() {
  const t = useT();
  const listFn = useServerFn(listReports);
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["reports", "list"],
    queryFn: () => listFn(),
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    refetchIntervalInBackground: false,
  });
  const reports = data ?? [];

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          {t("home.currentReports")}
        </h2>
        <Link
          to="/hlasenia"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          {t("home.allReports")}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      {isPending || isError ? <ReportsLoadNotice error={isError} retry={refetch} fetching={isFetching} /> : null}
      <ClientOnly fallback={<MapFallback />}>
        <Suspense fallback={<MapFallback />}>
          <ReportsMap reports={reports} />
        </Suspense>
      </ClientOnly>
    </section>
  );
}
