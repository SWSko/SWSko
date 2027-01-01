import { useT } from "@/i18n";
import AdminVideoExport from "@/components/AdminVideoExport";
import WindHourImageExport from "@/components/WindHourImageExport";
import WindDayRecords from "@/components/WindDayRecords";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Compass, Wind } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";
import { Button } from "@/components/ui/button";

const WindMap = lazyRetry(() => import("@/components/WindMap"));
const WindDirectionMap = lazyRetry(() => import("@/components/WindDirectionMap"));

export const Route = createFileRoute("/vietor")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/vietor" },
      { title: "Mapa vetra — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Namerané nárazy vetra zo staníc SHMÚ nad Slovenskom. Pri nárazoch nad 54 km/h vzniká automatické hlásenie a upozornenie.",
      },
      { property: "og:title", content: "Mapa vetra — SWS" },
      {
        property: "og:description",
        content: "Aktuálne nárazy vetra zo staníc SHMÚ nad Slovenskom.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/vietor" }],
  }),
  component: WindPage,
});

function WindPage() {
  const t = useT();
  usePageView("page", "vietor");
  const [view, setView] = useState<"gusts" | "direction">("gusts");
  const views = [
    ["gusts", Wind, t("map.wind.view.gusts")],
    ["direction", Compass, t("map.wind.view.direction")],
  ] as const;
  return (
    <MapPageLayout
      stationData
      title={t("map.page.wind.title")}
      description={view === "gusts" ? t("map.page.wind.intro") : t("map.page.wind.introDirection")}
      icon={Wind}
      controls={
        <div
          role="group"
          aria-label={t("map.page.wind.title")}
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
      exports={
        <>
          {view === "gusts" ? <WindHourImageExport /> : null}
          <AdminVideoExport key={view} kind={view === "gusts" ? "gust" : "direction"} />
        </>
      }
      details={<p>{view === "gusts" ? t("map.page.wind.note") : t("map.winddir.note")}</p>}
    >
      {view === "gusts" ? (
        <>
          <WindDayRecords />
          <WindMap />
        </>
      ) : (
        <WindDirectionMap />
      )}
    </MapPageLayout>
  );
}
