import { createFileRoute } from "@tanstack/react-router";
import { usePageView } from "@/components/ViewCounter";
import DistrictForecastView from "@/components/DistrictForecastView";

export const Route = createFileRoute("/at/predpoved-okresy")({
  validateSearch: (search: Record<string, unknown>) => ({
    okres: typeof search["okres"] === "string" ? (search["okres"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/at/predpoved-okresy" },
      { title: "Předpověď na 3 dny podle okresů ČR — modely | SWS" },
      {
        name: "description",
        content:
          "Vyber český okres a porovnaj predpovedné modely: teploty, zrážky, šanca na búrky a vietor na najbližšie 3 dni.",
      },
      { property: "og:title", content: "Predpoveď na 3 dni pre každý okres ČR" },
      {
        property: "og:description",
        content:
          "Porovnanie modelov ICON, ICON-D2, ECMWF, GFS, ARPEGE, UKMO a HARMONIE pre 94 okresov Rakúska.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/at/predpoved-okresy" }],
  }),
  component: AtDistrictForecastPage,
});

function AtDistrictForecastPage() {
  usePageView("page", "at-predpoved-okresy");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const okres = search.okres ?? null;

  return (
    <DistrictForecastView
      country="AT"
      okres={okres}
      onOkresChange={(name) => void navigate({ search: { okres: name }, replace: true })}
      shareUrl="https://swsko.sk/at/predpoved-okresy"
    />
  );
}
