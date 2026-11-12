import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead, countryPageUrl } from "@/lib/country-pages";
import { usePageView } from "@/components/ViewCounter";
import DistrictForecastView from "@/components/DistrictForecastView";

export const Route = createFileRoute("/hu/predpoved-okresy")({
  validateSearch: (search: Record<string, unknown>) => ({
    okres: typeof search["okres"] === "string" ? (search["okres"] as string) : undefined,
  }),
  head: () => countryPageHead("HU", "predpoved-okresy"),
  component: Page,
});

function Page() {
  usePageView("page", "hu-predpoved-okresy");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <DistrictForecastView
      country="HU"
      okres={search.okres ?? null}
      onOkresChange={(name) => void navigate({ search: { okres: name }, replace: true })}
      shareUrl={countryPageUrl("HU", "predpoved-okresy")}
    />
  );
}
