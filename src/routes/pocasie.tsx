import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const WeatherPanel = lazy(() => import("@/components/WeatherPanel"));

export const Route = createFileRoute("/pocasie")({
  head: () => ({
    meta: [
      { title: "Aktuálne počasie na Slovensku — mapa | SWS" },
      {
        name: "description",
        content:
          "Interaktívna mapa Slovenska s aktuálnou teplotou, oblačnosťou a stavom počasia v hlavných mestách.",
      },
      { property: "og:title", content: "Aktuálne počasie na Slovensku" },
      {
        property: "og:description",
        content: "Teplota a stav počasia v hlavných slovenských mestách v reálnom čase.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PocasiePage,
});

function PocasiePage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Aktuálne počasie na Slovensku
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Vyhľadajte si ľubovoľnú obec alebo si pozrite prehľadnú tabuľku
          slovenských miest. Dáta sa obnovujú každých 15 minút.
        </p>
      </header>

      <Suspense
        fallback={
          <div className="h-[600px] w-full animate-pulse rounded-xl border border-border bg-card" />
        }
      >
        <WeatherPanel />
      </Suspense>
    </div>
  );
}