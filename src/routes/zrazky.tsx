import { useT } from "@/i18n";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense, useState } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { CloudRain, Loader2, Radar as RadarIcon, MapPin } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapTabs from "@/components/MapTabs";
import ShareButtons from "@/components/ShareButtons";

const PrecipMap = lazyRetry(() => import("@/components/PrecipMap"));
const StationPrecipMap = lazyRetry(() => import("@/components/StationPrecipMap"));

export const Route = createFileRoute("/zrazky")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Mapa zrážok — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Kde práve prší na Slovensku. Radarové zrážky premietnuté do mapy okresov, intenzita dažďa a odhad smeru pohybu zrážkových pásov.",
      },
      { property: "og:title", content: "Mapa zrážok — SWS" },
      {
        property: "og:description",
        content: "Aktuálne zrážky nad Slovenskom podľa okresov, intenzita a smer pohybu.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/zrazky" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/zrazky" }],
  }),
  component: PrecipPage,
});

function PrecipPage() {
  const t = useT();
  usePageView("page", "zrazky");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const [view, setView] = useState<"radar" | "stations">("radar");
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs />
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-400/15 text-sky-400">
            <CloudRain className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.precip.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("map.page.precip.intro")}
            </p>
          </div>
        </div>
      </div>

      <div className="mb-4 inline-flex rounded-xl border border-border/70 bg-card/60 p-1">
        <button
          type="button"
          onClick={() => setView("radar")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
            view === "radar" ? "bg-sky-400/15 text-sky-300" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <RadarIcon className="h-4 w-4" /> {t("map.precip.view.radar")}
        </button>
        <button
          type="button"
          onClick={() => setView("stations")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
            view === "stations" ? "bg-sky-400/15 text-sky-300" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <MapPin className="h-4 w-4" /> {t("map.precip.view.stations")}
        </button>
      </div>

      <Suspense
        fallback={
          <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        {view === "radar" ? <PrecipMap /> : <StationPrecipMap />}
      </Suspense>

      <p className="mt-4 text-xs text-muted-foreground">
        {view === "radar" ? t("map.page.precip.note") : t("map.stprecip.note")}
      </p>

      <ShareButtons
        url={shareUrl}
        title={t("map.page.precip.title") + " — Severe Weather Slovakia"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
