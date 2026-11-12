import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead } from "@/lib/country-pages";
import { CountryRadarPage } from "@/components/country/CountryMapPages";

export const Route = createFileRoute("/at/radar")({
  ssr: false,
  head: () => countryPageHead("AT", "radar"),
  component: Page,
});

function Page() {
  return <CountryRadarPage country="AT" />;
}
