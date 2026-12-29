import { useT } from "@/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { lazyRetry } from "@/lib/lazy-retry";
import { Zap } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";
import AdminVideoExport from "@/components/AdminVideoExport";

const LightningMap = lazyRetry(() => import("@/components/LightningMap"));

export const Route = createFileRoute("/blesky")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/blesky" },
      { title: "Mapa bleskov — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Živá mapa bleskových výbojov nad Slovenskom podľa okresov. Pri 5 výbojoch v okrese za 15 minút vzniká hlásenie o búrke.",
      },
      { property: "og:title", content: "Mapa bleskov — SWS" },
      {
        property: "og:description",
        content: "Živé bleskové výboje nad Slovenskom a detekcia búrok.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/blesky" }],
  }),
  component: LightningPage,
});

function LightningPage() {
  const t = useT();
  usePageView("page", "blesky");
  return (
    <MapPageLayout
      title={t("map.page.lightning.title")}
      description={t("map.page.lightning.intro")}
      icon={Zap}
      tone="lightning"
      exports={<AdminVideoExport kind="lightning" />}
      details={<p>{t("map.page.lightning.note")}</p>}
    >
      <LightningMap />
    </MapPageLayout>
  );
}
