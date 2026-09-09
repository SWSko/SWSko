import { Suspense } from "react";
import { Link } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, Loader2, Wind } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { getCzStations } from "@/lib/cz-stations.functions";
import { getAtStations } from "@/lib/at-stations.functions";
import type { StationReading } from "@/lib/station-types";

const CountryTemperatureMap = lazyRetry(() => import("@/components/CountryTemperatureMap"));
const CzReportsMap = lazyRetry(() => import("@/components/CzReportsMap"));
const AtReportsMap = lazyRetry(() => import("@/components/AtReportsMap"));
const HomeSkyToday = lazyRetry(() => import("@/components/HomeSkyToday"));

type Country = "CZ" | "AT";

const CONF: Record<
  Country,
  {
    name: string;
    inCountry: string;
    tz: string;
    geoUrl: string;
    center: [number, number];
    source: string;
    weatherPath: string;
    reportsPath: string;
  }
> = {
  CZ: {
    name: "Česko",
    inCountry: "v Česku",
    tz: "Europe/Prague",
    geoUrl: "/data/cz-districts.geojson",
    center: [49.8, 15.4],
    source: "Zdroj: ČHMÚ — automatické stanice, obnova každých 30 minút.",
    weatherPath: "/cz/pocasie",
    reportsPath: "/cz/hlasenia",
  },
  AT: {
    name: "Rakúsko",
    inCountry: "v Rakúsku",
    tz: "Europe/Vienna",
    geoUrl: "/data/at-districts.geojson",
    center: [47.6, 13.3],
    source: "Zdroj: GeoSphere Austria (TAWES) — obnova každých 30 minút.",
    weatherPath: "/at/pocasie",
    reportsPath: "/at/hlasenia",
  },
};

function MapFallback() {
  return (
    <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:aspect-[2/1]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function SectionSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <div className="h-40 w-full animate-pulse rounded-xl border border-border bg-card/40" />
    </div>
  );
}

function Tile({
  icon: Icon,
  color,
  label,
  value,
  place,
  time,
}: {
  icon: typeof Wind;
  color: string;
  label: string;
  value: string;
  place?: string | null;
  time?: string | null;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card/60 p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <Icon className={`h-3.5 w-3.5 ${color}`} aria-hidden />
        {label}
      </p>
      <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
      <p className="truncate text-[11px] text-muted-foreground">
        {place ?? "—"}
        {time ? ` · ${time}` : ""}
      </p>
    </div>
  );
}

/** Úvodná obrazovka pre Česko a Rakúsko — rovnaká skladba ako slovenská verzia. */
export default function CountryHome({ country }: { country: Country }) {
  const conf = CONF[country];
  const fetchCz = useServerFn(getCzStations);
  const fetchAt = useServerFn(getAtStations);

  const { data, isLoading } = useQuery({
    queryKey: ["country-stations", country],
    queryFn: () => (country === "CZ" ? fetchCz() : fetchAt()),
    staleTime: 15 * 60_000,
    refetchInterval: 15 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const hhmm = (iso: string) =>
    new Date(iso).toLocaleTimeString("sk-SK", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: conf.tz,
    });

  const stations: StationReading[] = data?.stations ?? [];
  const warmest = data?.warmest ?? null;
  const coldest = data?.coldest ?? null;
  const windiest = data?.windiest ?? null;

  return (
    <>
      <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6">
        <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
          Rekordy dňa {conf.inCountry}
        </h2>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-hidden>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-[86px] animate-pulse rounded-xl border border-border bg-card/40" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Tile
              icon={ArrowUp}
              color="text-orange-400"
              label="Najvyššia teplota"
              value={warmest ? `${warmest.temp.toFixed(1)} °C` : "—"}
              place={warmest?.name}
              time={warmest ? hhmm(warmest.obsTime) : null}
            />
            <Tile
              icon={ArrowDown}
              color="text-sky-400"
              label="Najnižšia teplota"
              value={coldest ? `${coldest.temp.toFixed(1)} °C` : "—"}
              place={coldest?.name}
              time={coldest ? hhmm(coldest.obsTime) : null}
            />
            <Tile
              icon={Wind}
              color="text-emerald-400"
              label="Najsilnejší náraz"
              value={
                windiest?.gust != null ? `${Math.round(windiest.gust * 3.6)} km/h` : "—"
              }
              place={windiest?.name}
              time={windiest ? hhmm(windiest.obsTime) : null}
            />
          </div>
        )}
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Aktuálne teploty — {conf.name}
          </h2>
          <Link to={conf.weatherPath} className="text-xs text-primary hover:underline">
            Všetky stanice
          </Link>
        </div>
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <ClientOnly fallback={<MapFallback />}>
            <Suspense fallback={<MapFallback />}>
              {stations.length > 0 ? (
                <CountryTemperatureMap
                  readings={stations}
                  geoUrl={conf.geoUrl}
                  center={conf.center}
                />
              ) : (
                <MapFallback />
              )}
            </Suspense>
          </ClientOnly>

          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-col sm:gap-4">
            <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 sm:flex-1 sm:p-5">
              <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
                <ArrowUp className="h-3.5 w-3.5 text-orange-400 sm:h-4 sm:w-4" />
                Najvyššia teplota
              </div>
              <div>
                <p className="mt-1 text-2xl font-extrabold text-orange-400 sm:mt-2 sm:text-4xl">
                  {warmest ? `${warmest.temp.toFixed(1)}°C` : "—"}
                </p>
                <p className="truncate text-sm text-muted-foreground">{warmest?.name ?? "—"}</p>
              </div>
              <p className="text-[10px] text-muted-foreground sm:text-[11px]">
                {warmest ? `meranie o ${hhmm(warmest.obsTime)}` : ""}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 sm:flex-1 sm:p-5">
              <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
                <ArrowDown className="h-3.5 w-3.5 text-sky-400 sm:h-4 sm:w-4" />
                Najnižšia teplota
              </div>
              <div>
                <p className="mt-1 text-2xl font-extrabold text-sky-400 sm:mt-2 sm:text-4xl">
                  {coldest ? `${coldest.temp.toFixed(1)}°C` : "—"}
                </p>
                <p className="truncate text-sm text-muted-foreground">{coldest?.name ?? "—"}</p>
              </div>
              <p className="text-[10px] text-muted-foreground sm:text-[11px]">
                {coldest ? `meranie o ${hhmm(coldest.obsTime)}` : ""}
              </p>
            </div>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">{conf.source}</p>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Aktuálne hlásenia
          </h2>
          <Link to={conf.reportsPath} className="text-xs font-semibold text-primary hover:underline">
            Všetky hlásenia
          </Link>
        </div>
        <ClientOnly fallback={<MapFallback />}>
          <Suspense fallback={<MapFallback />}>
            {country === "CZ" ? <CzReportsMap /> : <AtReportsMap />}
          </Suspense>
        </ClientOnly>
      </section>

      <ClientOnly fallback={<SectionSkeleton />}>
        <Suspense fallback={<SectionSkeleton />}>
          <HomeSkyToday />
        </Suspense>
      </ClientOnly>
    </>
  );
}
