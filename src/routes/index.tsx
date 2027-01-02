import { createFileRoute } from "@tanstack/react-router";
import HomePage from "@/components/HomePage";
import { listActiveFlashNews } from "@/lib/flash-news.functions";
import { getStormForecast } from "@/lib/storm-forecast.functions";
import { getSkObservations } from "@/lib/observations.functions";
import { getLatestForecast } from "@/lib/forecasts.functions";
import { listLatestArticles } from "@/lib/articles.functions";
import { getDayRecords } from "@/lib/day-records.functions";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    // Dáta úvodnej stránky pripravíme na serveri a pošleme ich prehliadaču spolu
    // s HTML – sekcie sa tak zobrazia hneď a obsah pri načítaní neposkakuje.
    // Ak zdroj (SHMÚ) mešká, stránku neblokujeme — dobehne v prehliadači.
    const prefetch = <T,>(queryKey: unknown[], queryFn: () => Promise<T>, staleTime: number) =>
      Promise.race([
        context.queryClient.ensureQueryData({ queryKey, queryFn, staleTime }),
        new Promise<undefined>((resolve) => setTimeout(resolve, 1500)),
      ]).catch(() => undefined);

    const entries = await Promise.all(
      HOME_QUERIES.map(async ([key, fn, stale]) => [key, await prefetch(key, fn, stale)] as const),
    );
    return { seed: entries.filter(([, v]) => v !== undefined) };
  },
  errorComponent: () => (
    <div className="mx-auto w-full max-w-7xl px-4 py-16 text-sm text-muted-foreground sm:px-6">
      Údaje sa nepodarilo načítať. Skúste stránku obnoviť.
    </div>
  ),
  notFoundComponent: () => (
    <div className="mx-auto w-full max-w-7xl px-4 py-16 text-sm text-muted-foreground sm:px-6">
      Stránka sa nenašla.
    </div>
  ),
  head: () => ({
    meta: [
      { title: "Severe Weather Slovakia — počasie, upozornenia a radar" },
      {
        name: "description",
        content:
          "Aktuálne upozornenia na búrky, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      {
        property: "og:title",
        content: "Severe Weather Slovakia — počasie, upozornenia a radar",
      },
      {
        property: "og:description",
        content:
          "Aktuálne upozornenia na búrky, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      { property: "og:url", content: "https://swsko.sk/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/" }],
  }),
  component: SeededHomePage,
});

const HOME_QUERIES: Array<[unknown[], () => Promise<unknown>, number]> = [
  [["flash-news", "SK"], () => listActiveFlashNews({ data: { country: "SK" } }), 5 * 60_000],
  [["sk-observations"], () => getSkObservations(), 10 * 60_000],
  [["storm-forecast"], () => getStormForecast({ data: { kind: "burky" } }), 5 * 60_000],
  [["snow-forecast"], () => getStormForecast({ data: { kind: "sneh" } }), 5 * 60_000],
  [["day-records"], () => getDayRecords(), 5 * 60_000],
  [["latest-articles"], () => listLatestArticles(), 5 * 60_000],
  [["latest-forecast"], () => getLatestForecast(), 5 * 60_000],
];

function SeededHomePage() {
  const { seed } = Route.useLoaderData();
  const queryClient = useQueryClient();
  // naplní cache ešte pred prvým vykreslením (server aj hydratácia v prehliadači)
  useState(() => {
    for (const [key, value] of seed) {
      if (queryClient.getQueryData(key as unknown[]) === undefined) {
        queryClient.setQueryData(key as unknown[], value);
      }
    }
  });
  return <HomePage />;
}
