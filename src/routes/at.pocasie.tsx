import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Suspense, useMemo, useState } from "react";
import { lazyRetry } from "@/lib/lazy-retry";

const CountryTemperatureMap = lazyRetry(() => import("@/components/CountryTemperatureMap"));

function MapFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}
import { Loader2, RotateCw, Thermometer, Snowflake, Wind } from "lucide-react";
import { getAtStations } from "@/lib/at-stations.functions";
import type { AtStationsPayload } from "@/lib/at-stations.server";
import { usePageView } from "@/components/ViewCounter";
import CountryImageExport from "@/components/CountryImageExport";
import { useIsStaff } from "@/hooks/useIsStaff";
import ShareButtons from "@/components/ShareButtons";
import { Button } from "@/components/ui/button";
import CountryStationDialog, { type CountryStation } from "@/components/CountryStationDialog";

export const Route = createFileRoute("/at/pocasie")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/at/pocasie" },
      { title: "Aktuálne teploty v Rakúsku — meteostanice GeoSphere Austria | SWS" },
      {
        name: "description",
        content:
          "Aktuálne teploty a vietor z automatických staníc GeoSphere Austria pre všetkých 94 rakúskych okresov. Obnova každých 30 minút.",
      },
      { property: "og:title", content: "Aktuálne teploty v Rakúsku" },
      {
        property: "og:description",
        content: "Merania staníc GeoSphere Austria podľa okresov — teplota, vietor, nárazy, vlhkosť a tlak.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/at/pocasie" }],
  }),
  component: AtWeatherPage,
});

function kmh(ms: number | null | undefined): string {
  if (ms == null) return "–";
  return `${Math.round(ms * 3.6)} km/h`;
}

function time(iso: string): string {
  return new Date(iso).toLocaleTimeString("sk-SK", {
    timeZone: "Europe/Vienna",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AtWeatherPage() {
  usePageView("page", "at-pocasie");
  const fetchStations = useServerFn(getAtStations);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CountryStation | null>(null);
  const { isAdmin } = useIsStaff();

  const { data, isLoading, isError, isFetching, refetch } = useQuery<AtStationsPayload>({
    queryKey: ["at-stations"],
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

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Aktuálne teploty v Rakúsku
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Merania automatických staníc GeoSphere Austria – jedna až dve stanice na každý český okres. Údaje sa
            obnovujú každých 30 minút.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {isAdmin ? (
          <CountryImageExport country="AT" kind="teploty" stations={data?.stations ?? []} />
        ) : null}
        <ShareButtons
          url="https://swsko.sk/at/pocasie"
          title="Aktuálne teploty v Rakúsku — SWS"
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
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card/60 p-4">
              <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                <Thermometer className="h-4 w-4" /> Najteplejšie
              </p>
              <p className="mt-2 text-2xl font-bold">
                {data.warmest ? `${data.warmest.temp.toFixed(1)} °C` : "–"}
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
                {data.coldest ? `${data.coldest.temp.toFixed(1)} °C` : "–"}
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

          <div className="mt-6 h-[40dvh] w-full sm:aspect-[2/1] sm:h-auto">
            <ClientOnly fallback={<MapFallback />}>
              <Suspense fallback={<MapFallback />}>
                <CountryTemperatureMap
                  onSelect={(r) => setSelected(r as CountryStation)}
                  readings={data.stations}
                  geoUrl="/data/at-districts.geojson"
                  center={[47.6, 13.3]}
                />
              </Suspense>
            </ClientOnly>
          </div>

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
                {rows.map((s) => (
                  <tr
                    key={s.id}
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
                    <td className="px-4 py-2.5 font-semibold">{s.temp.toFixed(1)} °C</td>
                    <td className="px-4 py-2.5">{kmh(s.wind)}</td>
                    <td className="px-4 py-2.5">{kmh(s.gust)}</td>
                    <td className="px-4 py-2.5">{s.humidity != null ? `${Math.round(s.humidity)} %` : "–"}</td>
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
            Zdroj dát: GeoSphere Austria (TAWES). Stanice nad 1000 m n. m.
            sa nezapočítavajú do teplotných rekordov. Aktualizované{" "}
            {new Date(data.updatedAt).toLocaleString("sk-SK", {
              timeZone: "Europe/Vienna",
              dateStyle: "short",
              timeStyle: "short",
            })}
            .
          </p>
        </>
      )}
      <CountryStationDialog
        station={selected}
        country="AT"
        timeZone="Europe/Vienna"
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
      />
    </div>
  );
}
