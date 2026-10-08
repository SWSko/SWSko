import type { CountryCode } from "@/lib/countries";
import { Suspense } from "react";
import { createFileRoute, ClientOnly, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import FlashNews from "@/components/FlashNews";
import LiveStrip from "@/components/LiveStrip";
import StormForecastBanner from "@/components/StormForecastBanner";
import HomeMyWeather from "@/components/HomeMyWeather";
import HereNow from "@/components/HereNow";
import StaleDataNotice from "@/components/StaleDataNotice";
import HomeDayRecords from "@/components/HomeDayRecords";

import HomeTemperatureMap from "@/components/HomeTemperatureMap";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import { useT } from "@/i18n";
import { listActiveFlashNews } from "@/lib/flash-news.functions";
import { getStormForecast } from "@/lib/storm-forecast.functions";
import { getSkObservations } from "@/lib/observations.functions";

const HomeReportsMap = lazyRetry(() => import("@/components/HomeReportsMap"));
const HomeFavoriteStations = lazyRetry(() => import("@/components/HomeFavoriteStations"));
const HomeSkyToday = lazyRetry(() => import("@/components/HomeSkyToday"));
const CountryHome = lazyRetry(() => import("@/components/home/CountryHome"));

function SectionSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <div
        className={`w-full animate-pulse rounded-xl border border-border bg-card/40 ${tall ? "aspect-[2/1]" : "h-40"}`}
      />
    </div>
  );
}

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
  component: Home,
});

const HERO: Record<CountryCode, { forecast: string; reports: string }> = {
  SK: { forecast: "/predpovede", reports: "/hlasenia" },
  CZ: { forecast: "/cz/predpoved-okresy", reports: "/cz/hlasenia" },
  AT: { forecast: "/at/predpoved-okresy", reports: "/at/hlasenia" },
  PL: { forecast: "/pl/predpoved-okresy", reports: "/pl/hlasenia" },
  HU: { forecast: "/hu/predpoved-okresy", reports: "/hu/hlasenia" },
};

function Home() {
  const t = useT();
  const [country] = useHomeCountry();
  const hero = HERO[country];

  return (
    <>
      <LiveStrip />
      <section className="relative overflow-hidden bg-gradient-hero">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-2 px-4 py-5 text-center sm:px-6 sm:py-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground backdrop-blur">
            <span className="h-1 w-1 animate-pulse rounded-full bg-primary" />
            {t(`home.badge.${country}`)}
          </span>
          <h1 className="max-w-4xl text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">
            Severe Weather <span className="text-gradient-primary">Slovakia</span>
          </h1>
          <p className="max-w-xl text-xs text-muted-foreground sm:text-sm">
            {t("home.subtitle")}
          </p>
          
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Link
              to={hero.forecast}
              className="inline-flex items-center gap-1.5 rounded-md bg-gradient-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-[1.02]"
            >
              {t("home.cta.forecast")}
              <ArrowRight className="h-3 w-3" />
            </Link>
            <Link
              to={hero.reports}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card/60 px-3 py-1.5 text-xs font-semibold text-foreground backdrop-blur transition-colors hover:bg-accent"
            >
              {t("home.cta.reports")}
            </Link>
          </div>
        </div>
      </section>

      {country !== "SK" ? (
        <ClientOnly fallback={<SectionSkeleton tall />}>
          <Suspense fallback={<SectionSkeleton tall />}>
            <CountryHome country={country} />
          </Suspense>
        </ClientOnly>
      ) : (
        <SkHome />
      )}
    </>
  );
}

function SkHome() {
  return (
    <>
      <FlashNews />
      <ClientOnly fallback={null}>
        <StormForecastBanner />
      </ClientOnly>
      <StaleDataNotice />
      <HereNow />
      <HomeMyWeather />
      <ClientOnly fallback={<SectionSkeleton tall />}>
        <HomeTemperatureMap />
      </ClientOnly>
      <ClientOnly fallback={null}>
        <HomeDayRecords />
      </ClientOnly>
      <ClientOnly fallback={<SectionSkeleton tall />}>
        <Suspense fallback={<SectionSkeleton tall />}>
          <HomeReportsMap />
        </Suspense>
      </ClientOnly>
      <ClientOnly fallback={<SectionSkeleton />}>
        <Suspense fallback={<SectionSkeleton />}>
          <HomeFavoriteStations />
        </Suspense>
      </ClientOnly>
      <ClientOnly fallback={<SectionSkeleton />}>
        <Suspense fallback={<SectionSkeleton />}>
          <HomeSkyToday />
        </Suspense>
      </ClientOnly>
    </>
  );
}
