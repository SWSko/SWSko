import { createFileRoute, ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Radar as RadarIcon, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import RadarScale from "@/components/RadarScale";

const EuroRadarMap = lazyRetry(() => import("@/components/EuroRadarMap"));

export const Route = createFileRoute("/radar-europa")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/radar-europa" },
      { title: "Radar zrážok — stredná Európa | SWS" },
      {
        name: "description",
        content:
          "Radarová mozaika strednej Európy z otvorených dát SHMÚ, ČHMÚ, GeoSphere Austria a DWD — animácia, blesky a stiahnutie obrázka.",
      },
      { property: "og:title", content: "Radar zrážok — stredná Európa" },
      {
        property: "og:description",
        content: "Mozaika radarov národných meteoslužieb s animáciou a bleskami.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/radar-europa" }],
  }),
  component: EuroRadarPage,
});

function LoadingFallback() {
  return (
    <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function EuroRadarPage() {
  usePageView("page", "radar-europa");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
            <RadarIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Radar zrážok — stredná Európa
            </h1>
            <p className="text-sm text-muted-foreground">
              Mozaika z otvorených dát SHMÚ, ČHMÚ, GeoSphere Austria a DWD
            </p>
          </div>
        </div>
      </header>

      <ClientOnly fallback={<LoadingFallback />}>
        <Suspense fallback={<LoadingFallback />}>
          <EuroRadarMap />
        </Suspense>
      </ClientOnly>

      <RadarScale className="mt-4" />

      <p className="mt-4 text-xs text-muted-foreground">
        Snímky jednotlivých služieb sa zosúlaďujú na 5-minútový krok. Ak niektorý zdroj dočasne
        nedodá dáta, mozaika sa zobrazí bez neho. Poľsko a Maďarsko zatiaľ nemajú verejný radarový
        kompozit, preto ich pokrytie závisí od dosahu susedných radarov.
      </p>

      <div className="mt-6">
        <ShareButtons url={shareUrl} title="Radar zrážok — stredná Európa" />
      </div>
    </div>
  );
}
