import { useT } from "@/i18n";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { CloudRain, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapTabs from "@/components/MapTabs";
import ShareButtons from "@/components/ShareButtons";

const PrecipMap = lazyRetry(() => import("@/components/PrecipMap"));

export const Route = createFileRoute("/cz/zrazky")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Mapa zrážok v Česku — SWS" },
      {
        name: "description",
        content:
          "Kde práve prší v Česku. Radarové zrážky premietnuté do mapy českých okresov a intenzita dažďa.",
      },
      { property: "og:title", content: "Mapa zrážok v Česku — SWS" },
      {
        property: "og:description",
        content: "Aktuálne zrážky nad Českom podľa okresov a ich intenzita.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/cz/zrazky" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/cz/zrazky" }],
  }),
  component: CzPrecipPage,
});

function CzPrecipPage() {
  const { t } = useT();
  usePageView("page", "cz-zrazky");
  const location = useLocation();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="CZ" />
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-400/15 text-sky-400">
          <CloudRain className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.cz.precip.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("map.page.cz.precip.intro")}
          </p>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <PrecipMap country="CZ" />
      </Suspense>

      <ShareButtons
        url={`https://swsko.sk${location.pathname}`}
        title={t("map.page.cz.precip.title") + " — SWS"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
