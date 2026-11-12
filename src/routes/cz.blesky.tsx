import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead } from "@/lib/country-pages";
import { CountryLightningPage } from "@/components/country/CountryMapPages";

export const Route = createFileRoute("/cz/blesky")({
  ssr: false,
  head: () => countryPageHead("CZ", "blesky"),
  component: Page,
});

function Page() {
  return <CountryLightningPage country="CZ" />;
}
