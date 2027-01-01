import { MapActionBar } from "@/components/MapActions";
import TemperatureImageExport from "@/components/TemperatureImageExport";
import { Suspense, useMemo, useState, type ReactNode } from "react";
import { HeatModeToggle } from "@/components/HeatToggle";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import SectionBoundary from "@/components/SectionBoundary";
import { Link, ClientOnly } from "@tanstack/react-router";
import { ArrowUp, ArrowDown, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { getSkObservations } from "@/lib/observations.functions";
import { isExcludedFromTemp } from "@/lib/shmu-stations";
import { useT } from "@/i18n";
import { fmtC } from "@/lib/format-num";
import { MapAreaToggle } from "@/components/MapAreaToggle";
import { mapAspectClass, useMapArea } from "@/lib/map-area";

const TemperatureMap = lazyRetry(() => import("@/components/TemperatureMap"));
const TempTrendMap = lazyRetry(() => import("@/components/TempTrendMap"));

type TempView = "now" | "trend";
const VIEWS: Array<[TempView, string]> = [
  ["now", "Teplota vzduchu"],
  ["trend", "Zmena za hodinu"],
];

function hhmm(iso: string): string {
  return new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

/** Mapa aktuálnych teplôt na úvodnej obrazovke s najvyšším a najnižším meraním. */
/**
 * `areaToggle` – prepínač Slovensko / Slovensko a okolie (stránka Teplota),
 * `children` – obsah medzi najvyššou/najnižšou teplotou a mapou (úvod).
 */
export default function HomeTemperatureMap({
  areaToggle = false,
  children,
}: { areaToggle?: boolean; children?: ReactNode } = {}) {
  const t = useT();
  const [savedArea, setArea] = useMapArea();
  const area = areaToggle ? savedArea : "sk";
  // stránka Teplota: aktuálna teplota alebo zmena za hodinu v tej istej mape
  const [view, setView] = useState<TempView>("now");
  const trend = areaToggle && view === "trend";
  const fetchObs = useServerFn(getSkObservations);
  const { data, isPending } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    refetchInterval: 10 * 60_000,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const readings = data ?? [];
  const sorted = useMemo(
    () => readings.filter((r) => !isExcludedFromTemp(r.name)).sort((a, b) => b.temp - a.temp),
    [readings],
  );
  const max = sorted[0];
  const min = sorted[sorted.length - 1];

  const sourceNote = max?.source === "SHMÚ" ? t("home.source.shmu") : t("home.source.metar");

  if (isPending && !data) {
    return (
      <section className="mx-auto flex w-full max-w-7xl justify-center px-4 py-10 sm:px-6">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </section>
    );
  }

  if (!max || !min) {
    return (
      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("home.currentTempsSk")}
          </h2>
          <Link to="/pocasie" className="text-xs text-primary hover:underline">
            {t("home.allStations")}
          </Link>
        </div>
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          {t("home.tempsDataError")}
        </div>
      </section>
    );
  }

  return (
    <section className="w-full py-6">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("home.currentTempsSk")}
          </h2>
          <Link to="/pocasie" className="text-xs text-primary hover:underline">
            {t("home.allStations")}
          </Link>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
                <ArrowUp className="h-3.5 w-3.5 text-orange-400 sm:h-4 sm:w-4" />
                {t("home.highestTemp")}
              </div>
              <p className="mt-1 text-2xl font-extrabold text-orange-400 sm:text-3xl">
                {fmtC(max.temp)}
              </p>
              <p className="truncate text-sm text-muted-foreground">{max.name}</p>
              <p className="text-[10px] text-muted-foreground sm:text-[11px]">
                {t("home.measuredAt", { time: hhmm(max.obsTime) })}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
                <ArrowDown className="h-3.5 w-3.5 text-sky-400 sm:h-4 sm:w-4" />
                {t("home.lowestTemp")}
              </div>
              <p className="mt-1 text-2xl font-extrabold text-sky-400 sm:text-3xl">
                {fmtC(min.temp)}
              </p>
              <p className="truncate text-sm text-muted-foreground">{min.name}</p>
              <p className="text-[10px] text-muted-foreground sm:text-[11px]">
                {t("home.measuredAt", { time: hhmm(min.obsTime) })}
              </p>
            </div>
          </div>
        </div>
      </div>
      {children}

      {areaToggle ? (
        <div className="mx-auto mb-2 flex w-full max-w-7xl flex-wrap items-center gap-2 px-4 sm:px-6">
          <div
            role="group"
            aria-label="Čo mapa ukazuje"
            className="inline-flex rounded-lg border border-border bg-card/60 p-1 backdrop-blur"
          >
            {VIEWS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => setView(key)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  view === key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <MapAreaToggle area={area} onChange={setArea} className="" />
          {trend ? null : <HeatModeToggle kind="temp" withValues className="!mb-0 sm:ml-auto" />}
        </div>
      ) : null}
      {trend ? (
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <p className="mb-3 max-w-3xl text-sm text-muted-foreground">
            O koľko °C sa na staniciach oteplilo (červená) alebo ochladilo (modrá) oproti meraniu
            spred hodiny. Porovnávajú sa 10-minútové záznamy staníc.
          </p>
          <ClientOnly fallback={null}>
            <Suspense
              fallback={
                <div className="flex aspect-[4/3] w-full items-center justify-center rounded-xl border border-border bg-card/40">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              }
            >
              <TempTrendMap areaToggle={false} />
            </Suspense>
          </ClientOnly>
        </div>
      ) : null}
      {areaToggle ? null : (
        <HeatModeToggle kind="temp" withValues className="px-4 sm:mx-auto sm:max-w-7xl sm:px-6" />
      )}
      {trend ? null : (
        <div className={`w-full sm:mx-auto sm:max-w-7xl sm:px-6 ${mapAspectClass(area)}`}>
          <ClientOnly
            fallback={
              <div className="flex h-full w-full items-center justify-center rounded-xl border border-border bg-card/40">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            }
          >
            <SectionBoundary
              fallback={
                <div className="flex h-full w-full items-center justify-center rounded-xl border border-border bg-card/40 p-4 text-sm text-muted-foreground">
                  {t("home.tempsDataError")}
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center rounded-xl border border-border bg-card/40">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                }
              >
                <TemperatureMap readings={readings} area={area} className="sm:rounded-xl" />
              </Suspense>
            </SectionBoundary>
          </ClientOnly>
        </div>
      )}
      {trend ? null : (
        <p className="mx-auto mt-2 w-full max-w-7xl px-4 text-[11px] text-muted-foreground sm:px-6">
          {sourceNote}
        </p>
      )}
      {areaToggle && !trend ? (
        <div className="px-4 sm:px-6">
          <MapActionBar>
            <TemperatureImageExport />
          </MapActionBar>
        </div>
      ) : null}
    </section>
  );
}
