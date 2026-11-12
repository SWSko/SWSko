import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead } from "@/lib/country-pages";
import CountryWeatherPage from "@/components/country/CountryWeatherPage";

export const Route = createFileRoute("/hu/pocasie")({
  head: () => countryPageHead("HU", "pocasie"),
  component: Page,
});

function Page() {
  return <CountryWeatherPage country="HU" />;
}
