import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead } from "@/lib/country-pages";
import { CountryPrecipPage } from "@/components/country/CountryMapPages";

export const Route = createFileRoute("/at/zrazky")({
  ssr: false,
  head: () => countryPageHead("AT", "zrazky"),
  component: Page,
});

function Page() {
  return <CountryPrecipPage country="AT" />;
}
