import { createFileRoute } from "@tanstack/react-router";
import { Layers } from "lucide-react";
import MapPageLayout from "@/components/MapPageLayout";
import PrecipViewNav from "@/components/PrecipViewNav";
import { usePageView } from "@/components/ViewCounter";
import { lazyRetry } from "@/lib/lazy-retry";

const RainAnalysisMap = lazyRetry(() => import("@/components/RainAnalysisMap"));

const TITLE = "Úhrn zrážok za 24 hodín";
const DESCRIPTION =
  "Úhrn zrážok na Slovensku za posledných 24 hodín. Farebná mapa z radaru a zrážkomerov SHMÚ, s posuvníkom, obrázkom a videom.";

export const Route = createFileRoute("/zrazky_/analyza-24h")({
  ssr: false,
  head: () => ({
    meta: [
      { title: `${TITLE} — Severe Weather Slovakia` },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: `${TITLE} — SWS` },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/zrazky/analyza-24h" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/zrazky/analyza-24h" }],
  }),
  component: RainAnalysisPage,
});

function RainAnalysisPage() {
  usePageView("page", "zrazky-analyza-24h");
  return (
    <MapPageLayout
      title={TITLE}
      description="Farby ukazujú úhrn zrážok, teda dažďa aj roztopeného snehu. Posúvaj čas alebo klikni na miesto a uvidíš hodnotu."
      icon={Layers}
      tone="precip"
      controls={<PrecipViewNav active="total" />}
      details={
        <p>
          Základ je radarový odhad SHMÚ za každú hodinu. Upravujeme ho podľa zrážkomerov, lebo
          samotný radar v horách a pri snežení ukazuje menej, než naozaj spadne. Za hranicami
          Slovenska zrážkomery nemáme, tam je odhad menej presný. Údaj pribudne každú celú hodinu,
          asi 20 minút po nej.
        </p>
      }
    >
      <RainAnalysisMap />
    </MapPageLayout>
  );
}
