import { useT } from "@/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { lazyRetry } from "@/lib/lazy-retry";
import { CloudRain } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";
import AdminVideoExport from "@/components/AdminVideoExport";
import PrecipViewNav from "@/components/PrecipViewNav";

const PrecipMap = lazyRetry(() => import("@/components/PrecipMap"));
const StationPrecipMap = lazyRetry(() => import("@/components/StationPrecipMap"));

export const Route = createFileRoute("/zrazky")({
  validateSearch: (s: Record<string, unknown>): { zobrazit?: "stanice" } =>
    s["zobrazit"] === "stanice" ? { zobrazit: "stanice" } : {},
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
  const view = Route.useSearch().zobrazit === "stanice" ? "stations" : "radar";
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
      controls={<PrecipViewNav active={view} />}
      details={<p>{view === "radar" ? t("map.page.precip.note") : t("map.stprecip.note")}</p>}
    >
      {view === "radar" ? <PrecipMap /> : <StationPrecipMap />}
    </MapPageLayout>
  );
}
