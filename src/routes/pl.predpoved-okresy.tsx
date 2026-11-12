import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead, countryPageUrl } from "@/lib/country-pages";
import { usePageView } from "@/components/ViewCounter";
import DistrictForecastView from "@/components/DistrictForecastView";

export const Route = createFileRoute("/pl/predpoved-okresy")({
  validateSearch: (search: Record<string, unknown>) => ({
    okres: typeof search["okres"] === "string" ? (search["okres"] as string) : undefined,
  }),
  head: () => countryPageHead("PL", "predpoved-okresy"),
  component: Page,
});

function Page() {
  usePageView("page", "pl-predpoved-okresy");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <DistrictForecastView
      country="PL"
      okres={search.okres ?? null}
      onOkresChange={(name) => void navigate({ search: { okres: name }, replace: true })}
      shareUrl={countryPageUrl("PL", "predpoved-okresy")}
    />
  );
}
