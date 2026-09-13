import { Suspense } from "react";
import { createFileRoute, ClientOnly, Link, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Thermometer } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";
import ScopedMapSection from "@/components/maps/ScopedMapSection";
import { getSkObservations } from "@/lib/observations.functions";
import { isExcludedFromTemp } from "@/lib/shmu-stations";

const TemperatureMap = lazyRetry(() => import("@/components/TemperatureMap"));

const TITLE = "Mapa teplôt — Slovensko, stredná Európa a celá Európa | SWS";
const DESC =
  "Aktuálne teploty na mape: Slovensko zo staníc SHMÚ, stredná Európa vrátane Česka a Rakúska a celoeurópsky prehľad.";

export const Route = createFileRoute("/teploty")({
  ssr: false,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: "Mapa teplôt — SWS" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/teploty" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/teploty" }],
  }),
  component: TemperaturePage,
});

function MapFallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function SkTemperatureMap() {
  const fetchObs = useServerFn(getSkObservations);
  const { data } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  const readings = (data ?? []).filter((r) => !isExcludedFromTemp(r.name));
  if (!readings.length) return <MapFallback />;
  return (
    <div className="aspect-[2/1] w-full">
      <ClientOnly fallback={<MapFallback />}>
        <Suspense fallback={<MapFallback />}>
          <TemperatureMap readings={readings} className="rounded-xl" />
        </Suspense>
      </ClientOnly>
    </div>
  );
}

function TemperaturePage() {
  usePageView("page", "teploty");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs />
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-400/15 text-orange-400">
            <Thermometer className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Mapa teplôt</h1>
            <p className="text-sm text-muted-foreground">
              Aktuálne merania na mape. Vyber si oblasť — Slovensko, stredná Európa alebo celá
              Európa.
            </p>
          </div>
        </div>
      </header>

      <ScopedMapSection focus="teploty" skView={<SkTemperatureMap />} />

      <p className="mt-4 text-xs text-muted-foreground">
        Slovensko, Česko a Rakúsko sú z meraní národných meteoslužieb, zvyšok Európy z verejnej
        služby Open-Meteo.{" "}
        <Link to="/pocasie" className="text-primary hover:underline">
          Tabuľka všetkých staníc SHMÚ
        </Link>
      </p>

      <ShareButtons
        url={shareUrl}
        title="Mapa teplôt — Severe Weather Slovakia"
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
