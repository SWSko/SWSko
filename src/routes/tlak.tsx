import { useT } from "@/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Gauge, TrendingDown } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";
import AdminVideoExport from "@/components/AdminVideoExport";
import { Button } from "@/components/ui/button";

const PressureMap = lazyRetry(() => import("@/components/PressureMap"));

export const Route = createFileRoute("/tlak")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/tlak" },
      { title: "Mapa tlaku vzduchu — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Aktuálny tlak vzduchu na staniciach SHMÚ a tlaková bilancia – o koľko hPa tlak klesol alebo stúpol za poslednú hodinu.",
      },
      { property: "og:title", content: "Mapa tlaku vzduchu — SWS" },
      {
        property: "og:description",
        content: "Tlak vzduchu a jeho zmena za poslednú hodinu na staniciach SHMÚ.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/tlak" }],
  }),
  component: PressurePage,
});

function PressurePage() {
  const t = useT();
  usePageView("page", "tlak");
  const [view, setView] = useState<"now" | "trend">("now");
  const views = [
    ["now", Gauge, t("map.pressure.view.now")],
    ["trend", TrendingDown, t("map.pressure.view.trend")],
  ] as const;
  return (
    <MapPageLayout
      stationData
      title={t("map.page.pressure.title")}
      description={
        view === "now" ? t("map.page.pressure.intro") : t("map.page.pressure.introTrend")
      }
      icon={Gauge}
      controls={
        <div
          role="group"
          aria-label={t("map.page.pressure.title")}
          className="flex max-w-full flex-wrap gap-1 rounded-xl border border-border/70 bg-card/60 p-1"
        >
          {views.map(([key, Icon, label]) => (
            <Button
              key={key}
              variant="ghost"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={view === key ? "bg-primary/15 text-primary" : "text-muted-foreground"}
            >
              <Icon /> {label}
            </Button>
          ))}
        </div>
      }
      exports={<AdminVideoExport key={view} kind={view === "now" ? "pressure" : "pressureTrend"} />}
      details={<p>{t("map.page.pressure.note")}</p>}
    >
      <PressureMap view={view} />
    </MapPageLayout>
  );
}
