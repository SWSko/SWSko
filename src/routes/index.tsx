import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import FlashNews from "@/components/FlashNews";
import HomeMyWeather from "@/components/HomeMyWeather";
import StaleDataNotice from "@/components/StaleDataNotice";
import TempExtremes from "@/components/TempExtremes";
import HomeFavoriteStations from "@/components/HomeFavoriteStations";
import HomeReportsMap from "@/components/HomeReportsMap";
import HomeSkyToday from "@/components/HomeSkyToday";
import { listActiveFlashNews } from "@/lib/flash-news.functions";
import { getSkDailyExtremes, getSkObservations } from "@/lib/observations.functions";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    // dáta úvodnej stránky sa pripravia už na serveri, aby sa zobrazili okamžite
    await Promise.all([
      context.queryClient.ensureQueryData({
        queryKey: ["flash-news"],
        queryFn: () => listActiveFlashNews(),
        staleTime: 5 * 60_000,
      }),
      context.queryClient.ensureQueryData({
        queryKey: ["sk-observations"],
        queryFn: () => getSkObservations(),
        staleTime: 10 * 60_000,
      }),
    ]);
    // denné extrémy: ak sa nepodarí načítať na serveri, dotiahne ich klient
    try {
      await context.queryClient.ensureQueryData({
        queryKey: ["sk-daily-extremes"],
        queryFn: () => getSkDailyExtremes(),
        staleTime: 5 * 60_000,
      });
    } catch {
      context.queryClient.removeQueries({ queryKey: ["sk-daily-extremes"] });
    }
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
      { property: "og:url", content: "/" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-hero">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-4 px-4 py-12 text-center sm:px-6 sm:py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
            Živé sledovanie počasia nad Slovenskom
          </span>
          <h1 className="max-w-4xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Severe Weather <span className="text-gradient-primary">Slovakia</span>
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Predpovede, radar a komunitné hlásenia — všetko na jednom mieste, rýchlo a prehľadne.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link
              to="/predpovede"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-[1.02]"
            >
              Zobraziť predpovede
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/hlasenia"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card/60 px-4 py-2 text-sm font-semibold text-foreground backdrop-blur transition-colors hover:bg-accent"
            >
              Hlásenia
            </Link>
          </div>
        </div>
      </section>

      <FlashNews />
      <StaleDataNotice />
      <HomeMyWeather />
      <HomeFavoriteStations />
      <HomeReportsMap />
      <TempExtremes />
      <HomeSkyToday />
    </>
  );
}
