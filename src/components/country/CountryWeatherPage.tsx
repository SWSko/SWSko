import { Suspense, useMemo, useState } from "react";
import { HeatModeToggle } from "@/components/HeatToggle";
import { ClientOnly } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RotateCw, Thermometer, Snowflake, Wind } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { COUNTRY_SLUG, countryPageUrl, type NeighborCountry } from "@/lib/country-pages";
import { getCzStations } from "@/lib/cz-stations.functions";
import { getAtStations } from "@/lib/at-stations.functions";
import { getHuStations } from "@/lib/hu-stations.functions";
import { getPlStations } from "@/lib/pl-stations.functions";
import type { CzStationsPayload } from "@/lib/cz-stations.server";
import ModelEstimateNotice from "@/components/ModelEstimateNotice";
import { usePageView } from "@/components/ViewCounter";
import CountryImageExport from "@/components/CountryImageExport";
import { useIsStaff } from "@/hooks/useIsStaff";
import ShareButtons from "@/components/ShareButtons";
import { Button } from "@/components/ui/button";
import CountryStationDialog, { type CountryStation } from "@/components/CountryStationDialog";
import { fmtC } from "@/lib/format-num";

const CountryTemperatureMap = lazyRetry(() => import("@/components/CountryTemperatureMap"));

/** Všetky štyri krajiny vracajú rovnaký tvar dát. */
type StationsPayload = CzStationsPayload;

const STATION_FNS = {
  CZ: getCzStations,
  AT: getAtStations,
  HU: getHuStations,
  PL: getPlStations,
} satisfies Record<NeighborCountry, unknown>;

const CONF: Record<
  NeighborCountry,
  {
    timeZone: string;
    center: [number, number];
    /** Nadpis stránky a zároveň titulok pri zdieľaní. */
    title: string;
    intro: string;
    source: string;
  }
> = {
  CZ: {
    timeZone: "Europe/Prague",
    center: [49.8, 15.5],
    title: "Teplota vzduchu v Česku",
    intro:
      "Merania automatických staníc ČHMÚ – jedna až dve stanice na každý český okres. Údaje sa obnovujú každých 30 minút.",
    source: "Český hydrometeorologický ústav (opendata.chmi.cz)",
  },
  AT: {
    timeZone: "Europe/Vienna",
    center: [47.6, 13.3],
    title: "Teplota vzduchu v Rakúsku",
    intro:
      "Merania automatických staníc GeoSphere Austria podľa rakúskych okresov. Údaje sa obnovujú každých 30 minút.",
    source: "GeoSphere Austria (TAWES)",
  },
  HU: {
    timeZone: "Europe/Budapest",
    center: [47.1, 19.4],
    title: "Teplota vzduchu v Maďarsku",
    intro:
      "Merania automatických staníc HungaroMet – jedna až dve stanice na maďarskú župu. Údaje sa obnovujú každých 30 minút.",
    source: "HungaroMet",
  },
  PL: {
    timeZone: "Europe/Warsaw",
    center: [52.1, 19.4],
    title: "Teplota vzduchu v Poľsku",
    intro:
      "Merania automatických staníc IMGW-PIB – jedna až dve stanice na poľský okres. Údaje sa obnovujú raz za hodinu.",
    source: "IMGW-PIB",
  },
};

function MapFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function kmh(ms: number | null | undefined): string {
  if (ms == null) return "–";
  return `${Math.round(ms * 3.6)} km/h`;
}

/** Aktuálne merania staníc susednej krajiny: prehľad, mapa a tabuľka. */
export default function CountryWeatherPage({ country }: { country: NeighborCountry }) {
  const cc = COUNTRY_SLUG[country];
  const conf = CONF[country];
  usePageView("page", `${cc}-pocasie`);
  const fetchStations = useServerFn(STATION_FNS[country]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CountryStation | null>(null);
  const { isAdmin } = useIsStaff();

  const { data, isLoading, isError, isFetching, refetch } = useQuery<StationsPayload>({
    queryKey: [`${cc}-stations`],
    queryFn: () => fetchStations(),
    staleTime: 30 * 60_000,
    refetchInterval: 30 * 60_000,
    retry: 1,
  });

  const rows = useMemo(() => {
    const list = data?.stations ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) => s.name.toLowerCase().includes(q) || s.okres.toLowerCase().includes(q),
    );
  }, [data, query]);

  const time = (iso: string): string =>
    new Date(iso).toLocaleTimeString("sk-SK", {
      timeZone: conf.timeZone,
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{conf.title}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{conf.intro}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ShareButtons
            url={countryPageUrl(country, "pocasie")}
            title={`${conf.title} — SWS`}
            variant="compact"
          />
        </div>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card/60 p-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : isError || !data ? (
        <div className="rounded-xl border border-border bg-card/60 p-10 text-center text-muted-foreground">
          <p>Merania sa nepodarilo načítať.</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => void refetch()}>
            <RotateCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Skúsiť znova
          </Button>
        </div>
      ) : (
        <>
          {data.estimated ? <ModelEstimateNotice source="ČHMÚ" className="mb-4" /> : null}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card/60 p-4">
              <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                <Thermometer className="h-4 w-4" /> Najteplejšie
              </p>
              <p className="mt-2 text-2xl font-bold">
                {data.warmest ? `${fmtC(data.warmest.temp)}` : "–"}
              </p>
              <p className="text-sm text-muted-foreground">
                {data.warmest ? `${data.warmest.name} · ${data.warmest.okres}` : ""}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card/60 p-4">
              <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                <Snowflake className="h-4 w-4" /> Najchladnejšie
              </p>
              <p className="mt-2 text-2xl font-bold">
                {data.coldest ? `${fmtC(data.coldest.temp)}` : "–"}
              </p>
              <p className="text-sm text-muted-foreground">
                {data.coldest ? `${data.coldest.name} · ${data.coldest.okres}` : ""}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card/60 p-4">
              <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                <Wind className="h-4 w-4" /> Najsilnejší náraz
              </p>
              <p className="mt-2 text-2xl font-bold">{kmh(data.windiest?.gust ?? null)}</p>
              <p className="text-sm text-muted-foreground">
                {data.windiest ? `${data.windiest.name} · ${data.windiest.okres}` : ""}
              </p>
            </div>
          </div>

          <HeatModeToggle kind="temp" withValues className="mt-6" />
          <div className="aspect-[4/3] w-full sm:aspect-[2/1]">
            <ClientOnly fallback={<MapFallback />}>
              <Suspense fallback={<MapFallback />}>
                <CountryTemperatureMap
                  onSelect={(r) => setSelected(r as CountryStation)}
                  readings={data.stations}
                  geoUrl={`/data/${cc}-districts.geojson`}
                  center={conf.center}
                />
              </Suspense>
            </ClientOnly>
          </div>
          {isAdmin ? (
            <div className="mt-3 flex justify-center">
              <CountryImageExport country={country} kind="teploty" stations={data.stations} />
            </div>
          ) : null}

          <div className="mt-6 max-w-sm">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Hľadať stanicu alebo okres…"
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-card/60">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Stanica</th>
                  <th className="px-4 py-3">Okres</th>
                  <th className="px-4 py-3">Teplota</th>
                  <th className="px-4 py-3">Vietor</th>
                  <th className="px-4 py-3">Nárazy</th>
                  <th className="px-4 py-3">Vlhkosť</th>
                  <th className="px-4 py-3">Tlak</th>
                  <th className="px-4 py-3">Čas</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s, i) => (
                  <tr
                    // Index v kľúči chráni pred duplicitnými ID staníc (pôvodne len na maďarskej stránke).
                    key={`${s.id}-${i}`}
                    onClick={() => setSelected(s)}
                    className="cursor-pointer border-b border-border/60 last:border-0 hover:bg-accent/30"
                  >
                    <th scope="row" className="px-4 py-2.5 text-left font-medium">
                      <span className="underline decoration-dotted underline-offset-2">
                        {s.name}
                      </span>
                      {!s.tempRanked ? (
                        <span className="ml-2 text-[11px] text-muted-foreground">horská</span>
                      ) : null}
                    </th>
                    <td className="px-4 py-2.5 text-muted-foreground">{s.okres}</td>
                    <td className="px-4 py-2.5 font-semibold">{fmtC(s.temp)}</td>
                    <td className="px-4 py-2.5">{kmh(s.wind)}</td>
                    <td className="px-4 py-2.5">{kmh(s.gust)}</td>
                    <td className="px-4 py-2.5">
                      {s.humidity != null ? `${Math.round(s.humidity)} %` : "–"}
                    </td>
                    <td className="px-4 py-2.5">
                      {s.pressure != null ? `${Math.round(s.pressure)} hPa` : "–"}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{time(s.obsTime)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-xs text-muted-foreground">
            Zdroj dát: {conf.source}. Stanice nad 1000 m n. m. sa nezapočítavajú do teplotných
            rekordov. Aktualizované{" "}
            {new Date(data.updatedAt).toLocaleString("sk-SK", {
              timeZone: conf.timeZone,
              dateStyle: "short",
              timeStyle: "short",
            })}
            .
          </p>
        </>
      )}
      <CountryStationDialog
        station={selected}
        country={country}
        timeZone={conf.timeZone}
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
      />
    </div>
  );
}
