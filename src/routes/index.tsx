import { createFileRoute } from "@tanstack/react-router";
import HomePage from "@/components/HomePage";
import { listActiveFlashNews } from "@/lib/flash-news.functions";
import { getStormForecast } from "@/lib/storm-forecast.functions";
import { getSkObservations } from "@/lib/observations.functions";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    // Dáta úvodnej stránky pripravíme na serveri, aby sa zobrazili okamžite.
    // Ak však zdroj (SHMÚ) mešká, stránku neblokujeme — dobehne v prehliadači.
    const withDeadline = (p: Promise<unknown>, ms: number) =>
      Promise.race([
        p,
        new Promise<void>((resolve) => setTimeout(resolve, ms)),
      ]).catch(() => undefined);

    await Promise.all([
      withDeadline(
        context.queryClient.ensureQueryData({
          queryKey: ["flash-news"],
          queryFn: () => listActiveFlashNews(),
          staleTime: 5 * 60_000,
        }),
        1500,
      ),
      withDeadline(
        context.queryClient.ensureQueryData({
          queryKey: ["sk-observations"],
          queryFn: () => getSkObservations(),
          staleTime: 10 * 60_000,
        }),
        1500,
      ),
      withDeadline(
        context.queryClient.ensureQueryData({
          queryKey: ["storm-forecast"],
          queryFn: () => getStormForecast(),
          staleTime: 5 * 60_000,
        }),
        1500,
      ),
    ]);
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
      { title: "Severe Weather Slovakia — počasie, výstrahy a radar" },
      {
        name: "description",
        content:
          "Aktuálne výstrahy pred búrkami, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      {
        property: "og:title",
        content: "Severe Weather Slovakia — počasie, výstrahy a radar",
      },
      {
        property: "og:description",
        content:
          "Aktuálne výstrahy pred búrkami, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      { property: "og:url", content: "https://swsko.sk/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/" }],
  }),
  component: HomePage,
});
