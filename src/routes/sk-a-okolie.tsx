import { useT } from "@/i18n";
import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import RegionMap from "@/components/RegionMap";

const TITLE = "Počasie SK a okolie — spoločná mapa SK, CZ, AT, PL, HU | SWS";
const DESC =
  "Veľká mapa Slovenska, Česka, Rakúska, Poľska a Maďarska naraz: zrážky, blesky, vietor, hlásenia, teplota vzduchu, tlakové útvary a odhad frontov na 24 hodín.";

export const Route = createFileRoute("/sk-a-okolie")({
  component: RegionPage,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: "Počasie SK a okolie" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/sk-a-okolie" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/sk-a-okolie" }],
  }),
});

function RegionPage() {
  const t = useT();
  return (
    <>
      <h1 className="sr-only">{t("map.page.region.title")}</h1>
      <ClientOnly fallback={<div className="h-[70vh]" />}>
        <RegionMap />
      </ClientOnly>
    </>
  );
}
