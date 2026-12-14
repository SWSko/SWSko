import { Suspense, useEffect, useState } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { ClientOnly, createFileRoute, useLocation } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import StationTable from "@/components/StationTable";
import TempHistoryTable from "@/components/TempHistoryTable";
import TemperatureImageExport from "@/components/TemperatureImageExport";
import TempWindowExport from "@/components/TempWindowExport";
import { useIsStaff } from "@/hooks/useIsStaff";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import StaleDataNotice from "@/components/StaleDataNotice";
import TopStations from "@/components/TopStations";
import HomeTemperatureMap from "@/components/HomeTemperatureMap";
import { MapLoadingFallback } from "@/components/MapPageLayout";

const StationDayExtremesMap = lazyRetry(() => import("@/components/StationDayExtremesMap"));
const TempTrendMap = lazyRetry(() => import("@/components/TempTrendMap"));

type Tab = "now" | "trend" | "history" | "map";

export const Route = createFileRoute("/pocasie")({
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/pocasie" },
      { title: "Teplota vzduchu na Slovensku — meteostanice | SWS" },
      {
        name: "description",
        content:
          "Teplota vzduchu zo všetkých automatických meteostaníc SHMÚ a mapa počasia Slovenska.",
      },
      { property: "og:title", content: "Teplota vzduchu na Slovensku" },
      {
        property: "og:description",
        content: "Merania zo všetkých meteostaníc SHMÚ v reálnom čase.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/pocasie" }],
  }),
  component: PocasiePage,
});

function PocasiePage() {
  usePageView("page", "pocasie");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const [tab, setTab] = useState<Tab>("now");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { isAdmin } = useIsStaff();

  useEffect(() => {
    if (!isAdmin && tab === "map") setTab("now");
  }, [isAdmin, tab]);

  return (
    <>
      {/* Rovnaká mapa teplôt ako na úvode, pod ňou pôvodný obsah stránky. */}
      <ClientOnly fallback={null}>
        <HomeTemperatureMap areaToggle />
      </ClientOnly>
    <div className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Teplota vzduchu</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Reálne merania zo všetkých automatických meteostaníc SHMÚ. Dáta sa priebežne obnovujú.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TemperatureImageExport />
          <TempWindowExport />
          <ShareButtons url={shareUrl} title="Teplota vzduchu na Slovensku — SWS" variant="compact" />
        </div>
      </header>

      <StaleDataNotice />

      <div className="mb-5 inline-flex rounded-lg border border-border bg-card/60 p-1 backdrop-blur">
        {(
          [
            ["now", "Teplota vzduchu"],
            ["trend", "Zmena za hodinu"],
            ["history", "Historické záznamy"],
            ...(isAdmin ? ([["map", "Mapa podľa dní"]] as const) : []),
          ] as ReadonlyArray<readonly [Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
              tab === key
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "now" && (
        <>
          <TopStations />
          <StationTable />
        </>
      )}
      {tab === "trend" &&
        (mounted ? (
          <>
            <h2 className="mb-1 text-lg font-semibold">Teplotná bilancia za poslednú hodinu</h2>
            <p className="mb-3 max-w-3xl text-sm text-muted-foreground">
              O koľko °C sa na staniciach SHMÚ oteplilo (červená) alebo ochladilo (modrá) oproti
              meraniu spred hodiny. Porovnávajú sa 10-minútové záznamy staníc.
            </p>
            <Suspense fallback={<MapLoadingFallback />}>
              <TempTrendMap />
            </Suspense>
          </>
        ) : null)}
      {tab === "history" && <TempHistoryTable />}
      {tab === "map" &&
        isAdmin &&
        (mounted ? (
          <Suspense
            fallback={
              <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            }
          >
            <StationDayExtremesMap />
          </Suspense>
        ) : null)}
    </div>
    </>
  );
}
