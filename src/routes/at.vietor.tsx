import { createFileRoute } from "@tanstack/react-router";
import { countryPageHead } from "@/lib/country-pages";
import { CountryWindPage } from "@/components/country/CountryMapPages";

export const Route = createFileRoute("/at/vietor")({
  ssr: false,
  head: () => countryPageHead("AT", "vietor"),
  component: Page,
});

function Page() {
  return <CountryWindPage country="AT" />;
}
