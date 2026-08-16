import { Suspense, useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Link, ClientOnly } from "@tanstack/react-router";
import { ArrowUp, ArrowDown, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { getSkObservations } from "@/lib/observations.functions";

const TemperatureMap = lazyRetry(() => import("@/components/TemperatureMap"));

function hhmm(iso: string): string {
  return new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

/** Mapa aktuálnych teplôt na úvodnej obrazovke s najvyšším a najnižším meraním. */
export default function HomeTemperatureMap() {
  const fetchObs = useServerFn(getSkObservations);
  const { data, isLoading } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    refetchInterval: 10 * 60_000,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const readings = data ?? [];
  const sorted = useMemo(() => [...readings].sort((a, b) => b.temp - a.temp), [readings]);
  const max = sorted[0];
  const min = sorted[sorted.length - 1];

  const sourceNote = max?.source === "SHMÚ"
    ? "Zdroj: SHMÚ open data — automatické meteostanice, reálne namerané hodnoty."
    : "Zdroj: letiskové meteostanice (METAR) — záložný zdroj reálnych meraní.";

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Aktuálne teploty na Slovensku
        </h2>
        <Link to="/pocasie" className="text-xs text-primary hover:underline">
          Všetky stanice
        </Link>
      </div>

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="aspect-[2/1] animate-pulse rounded-xl bg-muted" />
          <div className="flex flex-col gap-4">
            <div className="h-32 animate-pulse rounded-xl bg-muted" />
            <div className="h-32 animate-pulse rounded-xl bg-muted" />
          </div>
        </div>
      ) : !max || !min ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Údaje o teplote sa nepodarilo načítať.
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
            <ClientOnly
              fallback={
                <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                }
              >
                <TemperatureMap readings={readings} />
              </Suspense>
            </ClientOnly>

            <div className="flex flex-col gap-4">
              <div className="flex flex-1 flex-col justify-between rounded-xl border border-border bg-card p-5">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <ArrowUp className="h-4 w-4 text-orange-400" />
                  Najvyššia teplota
                </div>
                <div>
                  <p className="mt-2 text-4xl font-extrabold text-orange-400">{max.temp.toFixed(1)}°C</p>
                  <p className="text-sm text-muted-foreground">{max.name}</p>
                </div>
                <p className="text-[11px] text-muted-foreground">meranie o {hhmm(max.obsTime)}</p>
              </div>

              <div className="flex flex-1 flex-col justify-between rounded-xl border border-border bg-card p-5">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <ArrowDown className="h-4 w-4 text-sky-400" />
                  Najnižšia teplota
                </div>
                <div>
                  <p className="mt-2 text-4xl font-extrabold text-sky-400">{min.temp.toFixed(1)}°C</p>
                  <p className="text-sm text-muted-foreground">{min.name}</p>
                </div>
                <p className="text-[11px] text-muted-foreground">meranie o {hhmm(min.obsTime)}</p>
              </div>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">{sourceNote}</p>
        </>
      )}
    </section>
  );
}
