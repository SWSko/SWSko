import { useT } from "@/i18n";
import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import MapConsole from "@/components/mapa/MapConsole";
import StaleDataNotice from "@/components/StaleDataNotice";


const TITLE = "Mapová konzola | Severe Weather Slovakia";
const DESC =
  "Radar, zrážky, blesky, vietor a komunitné hlásenia na jednej mape Slovenska — s časovou osou a predpoveďou posunu radaru.";

export const Route = createFileRoute("/mapa")({
  component: MapaPage,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/mapa" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/mapa" }],
  }),
});

function MapaPage() {
  const { t } = useT();
  return (
    <>
      <h1 className="sr-only">{t("map.page.console.title")}</h1>
      <ClientOnly fallback={null}>
        <StaleDataNotice />
      </ClientOnly>
      <ClientOnly fallback={<div className="h-[70vh]" />}>
        <MapConsole />
      </ClientOnly>
    </>
  );
}

