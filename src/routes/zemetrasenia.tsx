import { createFileRoute } from "@tanstack/react-router";
import { Activity } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { usePageView } from "@/components/ViewCounter";
import MapPageLayout from "@/components/MapPageLayout";

const EarthquakeMap = lazyRetry(() => import("@/components/EarthquakeMap"));

export const Route = createFileRoute("/zemetrasenia")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/zemetrasenia" },
      { title: "Zemetrasenia na Slovensku a v strednej Európe — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Mapa a zoznam zemetrasení na Slovensku, v Česku, Rakúsku, Poľsku a Maďarsku za posledných 7 dní, mesiac alebo rok – magnitúda, hĺbka a miesto.",
      },
      { property: "og:title", content: "Zemetrasenia — SWS" },
      {
        property: "og:description",
        content: "Otrasy na Slovensku a v strednej Európe na mape a v zozname.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/zemetrasenia" }],
  }),
  component: QuakesPage,
});

function QuakesPage() {
  usePageView("page", "zemetrasenia");
  return (
    <MapPageLayout
      title="Zemetrasenia"
      description="Otrasy na Slovensku a v susedných krajinách – mapa, zoznam a najsilnejšie otrasy."
      icon={Activity}
      tone="radar"
      wide
      details={
        <>
          <p>
            Údaje sú z katalógu EMSC (Európske stredomorské seizmologické centrum) a obnovujú sa
            každých 5 minút. Pri slabých otrasoch môže byť magnitúda aj poloha neskôr spresnená.
          </p>
          <p>
            Zobrazujeme otrasy v SR, CZ, AT, PL a HU a do 30 km za ich hranicou. Odstrely v lomoch a
            baniach sú vynechané, ak ich katalóg ako odstrely označil. Na juhu Poľska ide často o
            otrasy spôsobené ťažbou uhlia a medi.
          </p>
        </>
      }
    >
      <EarthquakeMap />
    </MapPageLayout>
  );
}
