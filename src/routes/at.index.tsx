import { createFileRoute } from "@tanstack/react-router";
import HomePage from "@/components/HomePage";
import { countryHomeHead } from "@/lib/country-pages";

export const Route = createFileRoute("/at/")({
  head: () => countryHomeHead("AT"),
  component: Page,
});

function Page() {
  return <HomePage fixedCountry="AT" />;
}
