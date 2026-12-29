import { useT } from "@/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { CloudRain, Radar as RadarIcon, MapPin } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";
import AdminVideoExport from "@/components/AdminVideoExport";
import { Button } from "@/components/ui/button";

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
  const [view, setView] = useState<"radar" | "stations">("radar");
  return (
    <MapPageLayout
      stationData={view === "stations"}
      title={t("map.page.precip.title")}
      description={
        view === "radar" ? t("map.page.precip.intro") : t("map.page.precip.introStations")
      }
      icon={CloudRain}
      tone="precip"
      exports={view === "stations" ? <AdminVideoExport kind="rain" /> : undefined}
      controls={
        <div
          role="group"
          aria-label={t("map.page.precip.title")}
          className="flex max-w-full flex-wrap gap-1 rounded-xl border border-border/70 bg-card/60 p-1"
        >
          <Button
            variant="ghost"
            aria-pressed={view === "radar"}
            onClick={() => setView("radar")}
            className={
              view === "radar"
                ? "bg-map-precip/15 text-map-precip-selected"
                : "text-muted-foreground"
            }
          >
            <RadarIcon /> {t("map.precip.view.radar")}
          </Button>
          <Button
            variant="ghost"
            aria-pressed={view === "stations"}
            onClick={() => setView("stations")}
            className={
              view === "stations"
                ? "bg-map-precip/15 text-map-precip-selected"
                : "text-muted-foreground"
            }
          >
            <MapPin /> {t("map.precip.view.stations")}
          </Button>
        </div>
      }
      details={<p>{view === "radar" ? t("map.page.precip.note") : t("map.stprecip.note")}</p>}
    >
      {view === "radar" ? <PrecipMap /> : <StationPrecipMap />}
    </MapPageLayout>
  );
}
