import { useT } from "@/i18n";
import { createFileRoute, ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Radar as RadarIcon, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";
import RadarScale from "@/components/RadarScale";

const CzRadarMap = lazyRetry(() => import("@/components/CzRadarMap"));

export const Route = createFileRoute("/cz/radar")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/cz/radar" },
      { title: "Radar zrážok v Česku — ČHMÚ | SWS" },
      {
        name: "description",
        content: "Živý radar zrážok a animácia pohybu búrok nad Českom. Dáta ČHMÚ, krok 5 minút.",
      },
      { property: "og:title", content: "Radar zrážok v Česku — SWS" },
      { property: "og:description", content: "Živý radar zrážok nad Českom." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/cz/radar" }],
  }),
  component: CzRadarPage,
});

function LoadingFallback() {
  return (
    <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function CzRadarPage() {
  const { t } = useT();
  usePageView("page", "cz-radar");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="CZ" />
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
            <RadarIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.cz.radar.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("map.page.cz.radar.intro")}{" "}
              <a
                href="https://opendata.chmi.cz/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                ČHMÚ
              </a>
            </p>
          </div>
        </div>
      </header>

      <ClientOnly fallback={<LoadingFallback />}>
        <Suspense fallback={<LoadingFallback />}>
          <CzRadarMap />
        </Suspense>
      </ClientOnly>

      <RadarScale className="mt-4" />

      <p className="mt-4 text-xs text-muted-foreground">
        Radarová mozaika ČHMÚ (opendata) s 5-minútovým krokom, na našej stránke sa obnovuje každých
        10 minút. Dáta majú orientačný charakter.
      </p>

      <ShareButtons
        url={shareUrl}
        title={t("map.page.cz.radar.title") + " — SWS"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
