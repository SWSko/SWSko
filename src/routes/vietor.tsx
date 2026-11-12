import { useT } from "@/i18n";
import WindHourImageExport from "@/components/WindHourImageExport";
import { useIsStaff } from "@/hooks/useIsStaff";
import { createFileRoute } from "@tanstack/react-router";
import { lazyRetry } from "@/lib/lazy-retry";
import { Wind } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";

const WindMap = lazyRetry(() => import("@/components/WindMap"));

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
  const { isAdmin } = useIsStaff();
  return (
    <MapPageLayout title={t("map.page.wind.title")} description={t("map.page.wind.intro")} icon={Wind}
      controls={isAdmin ? <WindHourImageExport /> : undefined}
      details={<p>{t("map.page.wind.note")}</p>}
    >
      <WindMap />
    </MapPageLayout>
  );
}
