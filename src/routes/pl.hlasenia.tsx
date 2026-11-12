import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead } from "@/lib/country-pages";
import { CountryReportsPage } from "@/components/country/CountryMapPages";

export const Route = createFileRoute("/pl/hlasenia")({
  ssr: false,
  head: () => countryPageHead("PL", "hlasenia"),
  component: Page,
});

function Page() {
  return <CountryReportsPage country="PL" />;
}
