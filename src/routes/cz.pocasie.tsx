import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead } from "@/lib/country-pages";
import CountryWeatherPage from "@/components/country/CountryWeatherPage";

export const Route = createFileRoute("/cz/pocasie")({
  head: () => countryPageHead("CZ", "pocasie"),
  component: Page,
});

function Page() {
  return <CountryWeatherPage country="CZ" />;
}
