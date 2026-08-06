import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import StationTable from "@/components/StationTable";

const WeatherPanel = lazy(() => import("@/components/WeatherPanel"));

export const Route = createFileRoute("/pocasie")({
  head: () => ({
    meta: [
      { title: "Aktuálne teploty na Slovensku — meteostanice | SWS" },
      {
        name: "description",
        content:
          "Aktuálne teploty zo všetkých automatických meteostaníc SHMÚ a mapa počasia Slovenska.",
      },
      { property: "og:title", content: "Aktuálne teploty na Slovensku" },
      {
        property: "og:description",
        content: "Merania zo všetkých meteostaníc SHMÚ v reálnom čase.",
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
          Aktuálne teploty
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Reálne merania zo všetkých automatických meteostaníc SHMÚ, doplnené
          o vyhľadávanie počasia v ľubovoľnej obci. Dáta sa priebežne obnovujú.
        </p>
      </header>

      <div className="mb-8">
        <Suspense
          fallback={
            <div className="h-[600px] w-full animate-pulse rounded-xl border border-border bg-card" />
          }
        >
          <WeatherPanel />
        </Suspense>
      </div>

      <StationTable />
    </div>
  );
}