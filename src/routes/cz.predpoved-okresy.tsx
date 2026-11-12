import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead, countryPageUrl } from "@/lib/country-pages";
import { usePageView } from "@/components/ViewCounter";
import DistrictForecastView from "@/components/DistrictForecastView";

export const Route = createFileRoute("/cz/predpoved-okresy")({
  validateSearch: (search: Record<string, unknown>) => ({
    okres: typeof search["okres"] === "string" ? (search["okres"] as string) : undefined,
  }),
  head: () => countryPageHead("CZ", "predpoved-okresy"),
  component: Page,
});

function Page() {
  usePageView("page", "cz-predpoved-okresy");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <DistrictForecastView
      country="CZ"
      okres={search.okres ?? null}
      onOkresChange={(name) => void navigate({ search: { okres: name }, replace: true })}
      shareUrl={countryPageUrl("CZ", "predpoved-okresy")}
    />
  );
}
