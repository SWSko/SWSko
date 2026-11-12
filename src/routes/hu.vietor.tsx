import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead } from "@/lib/country-pages";
import { CountryWindPage } from "@/components/country/CountryMapPages";

export const Route = createFileRoute("/hu/vietor")({
  ssr: false,
  head: () => countryPageHead("HU", "vietor"),
  component: Page,
});

function Page() {
  return <CountryWindPage country="HU" />;
}
