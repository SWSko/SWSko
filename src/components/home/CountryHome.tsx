import { Suspense } from "react";
import { HeatModeToggle } from "@/components/HeatToggle";
import { Link } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, Loader2, Wind } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { getCzStations } from "@/lib/cz-stations.functions";
import ModelEstimateNotice from "@/components/ModelEstimateNotice";
import { getAtStations } from "@/lib/at-stations.functions";
import { getPlStations } from "@/lib/pl-stations.functions";
import { getHuStations } from "@/lib/hu-stations.functions";
import type { TranslationKey } from "@/i18n";
import type { StationReading } from "@/lib/station-types";
import { useT } from "@/i18n";
import { fmtC } from "@/lib/format-num";

const CountryTemperatureMap = lazyRetry(() => import("@/components/CountryTemperatureMap"));
const CountryReportsMap = lazyRetry(() => import("@/components/CountryReportsMap"));

type Country = "CZ" | "AT" | "PL" | "HU";

const CONF: Record<
  Country,
  {
    name: string;
    inCountry: string;
    tz: string;
    geoUrl: string;
    center: [number, number];
    sourceKey: TranslationKey;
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
    sourceKey: "home.source.chmu",
    weatherPath: "/cz/pocasie",
    reportsPath: "/cz/hlasenia",
  },
  AT: {
    name: "Rakúsko",
    inCountry: "v Rakúsku",
    tz: "Europe/Vienna",
    geoUrl: "/data/at-districts.geojson",
    center: [47.6, 13.3],
    sourceKey: "home.source.geosphere",
    weatherPath: "/at/pocasie",
    reportsPath: "/at/hlasenia",
  },
  PL: {
    name: "Poľsko",
    inCountry: "v Poľsku",
    tz: "Europe/Warsaw",
    geoUrl: "/data/pl-districts.geojson",
    center: [52.1, 19.4],
    sourceKey: "home.source.imgw",
    weatherPath: "/pl/pocasie",
    reportsPath: "/pl/hlasenia",
  },
  HU: {
    name: "Maďarsko",
    inCountry: "v Maďarsku",
    tz: "Europe/Budapest",
    geoUrl: "/data/hu-districts.geojson",
    center: [47.1, 19.4],
    sourceKey: "home.source.hungaromet",
    weatherPath: "/hu/pocasie",
    reportsPath: "/hu/hlasenia",
  },
};

function MapFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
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
  const t = useT();
  const conf = CONF[country];
  const fetchCz = useServerFn(getCzStations);
  const fetchAt = useServerFn(getAtStations);
  const fetchPl = useServerFn(getPlStations);
  const fetchHu = useServerFn(getHuStations);

  const { data, isLoading } = useQuery({
    queryKey: ["country-stations", country],
    queryFn: () =>
      country === "CZ"
        ? fetchCz()
        : country === "AT"
          ? fetchAt()
          : country === "PL"
            ? fetchPl()
            : fetchHu(),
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
      <section className="w-full py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("home.currentTemps", { name: conf.name })}
            </h2>
            <Link to={conf.weatherPath} className="text-xs text-primary hover:underline">
              {t("home.allStations")}
            </Link>
          </div>

          {data && "estimated" in data && data.estimated ? (
            <ModelEstimateNotice source="ČHMÚ" className="mb-3" />
          ) : null}
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
                  <ArrowUp className="h-3.5 w-3.5 text-orange-400 sm:h-4 sm:w-4" />
                  {t("home.highestTemp")}
                </div>
                <p className="mt-1 text-2xl font-extrabold text-orange-400 sm:text-3xl">
                  {warmest ? `${fmtC(warmest.temp)}` : "—"}
                </p>
                <p className="truncate text-sm text-muted-foreground">{warmest?.name ?? "—"}</p>
                <p className="text-[10px] text-muted-foreground sm:text-[11px]">
                  {warmest ? t("home.measuredAt", { time: hhmm(warmest.obsTime) }) : ""}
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
                  {coldest ? `${fmtC(coldest.temp)}` : "—"}
                </p>
                <p className="truncate text-sm text-muted-foreground">{coldest?.name ?? "—"}</p>
                <p className="text-[10px] text-muted-foreground sm:text-[11px]">
                  {coldest ? t("home.measuredAt", { time: hhmm(coldest.obsTime) }) : ""}
                </p>
              </div>
            </div>
          </div>
        </div>

        <HeatModeToggle kind="temp" withValues className="px-4 sm:mx-auto sm:max-w-7xl sm:px-6" />
        <div className="aspect-[4/3] w-full sm:mx-auto sm:aspect-[2/1] sm:max-w-7xl sm:px-6">
          <ClientOnly fallback={<MapFallback />}>
            <Suspense fallback={<MapFallback />}>
              {stations.length > 0 ? (
                <CountryTemperatureMap
                  readings={stations}
                  geoUrl={conf.geoUrl}
                  center={conf.center}
                  className="sm:rounded-xl"
                />
              ) : (
                <MapFallback />
              )}
            </Suspense>
          </ClientOnly>
        </div>
        <p className="mx-auto mt-2 w-full max-w-7xl px-4 text-[11px] text-muted-foreground sm:px-6">
          {t(conf.sourceKey)}
        </p>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
        <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
          {t("home.dayRecords", { place: conf.inCountry })}
        </h2>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-hidden>
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-[86px] animate-pulse rounded-xl border border-border bg-card/40"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Tile
              icon={ArrowUp}
              color="text-orange-400"
              label={t("home.highestTemp")}
              value={warmest ? `${fmtC(warmest.temp)}` : "—"}
              place={warmest?.name}
              time={warmest ? hhmm(warmest.obsTime) : null}
            />
            <Tile
              icon={ArrowDown}
              color="text-sky-400"
              label={t("home.lowestTemp")}
              value={coldest ? `${fmtC(coldest.temp)}` : "—"}
              place={coldest?.name}
              time={coldest ? hhmm(coldest.obsTime) : null}
            />
            <Tile
              icon={Wind}
              color="text-emerald-400"
              label={t("home.strongestGust")}
              value={windiest?.gust != null ? `${Math.round(windiest.gust * 3.6)} km/h` : "—"}
              place={windiest?.name}
              time={windiest ? hhmm(windiest.obsTime) : null}
            />
          </div>
        )}
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            {t("home.currentReports")}
          </h2>
          <Link
            to={conf.reportsPath}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {t("home.allReports")}
          </Link>
        </div>
        <ClientOnly fallback={<MapFallback />}>
          <Suspense fallback={<MapFallback />}>
            <CountryReportsMap country={country} />
          </Suspense>
        </ClientOnly>
      </section>
    </>
  );
}
