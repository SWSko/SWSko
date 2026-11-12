import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead } from "@/lib/country-pages";
import { CountryPrecipPage } from "@/components/country/CountryMapPages";

export const Route = createFileRoute("/cz/zrazky")({
  ssr: false,
  head: () => countryPageHead("CZ", "zrazky"),
  component: Page,
});

function Page() {
  return <CountryPrecipPage country="CZ" />;
}
