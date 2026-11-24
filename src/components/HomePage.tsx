import type { CountryCode } from "@/lib/countries";
import { Suspense, useEffect } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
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

const HERO: Record<CountryCode, { forecast: string; reports: string }> = {
  SK: { forecast: "/predpovede", reports: "/hlasenia" },
  CZ: { forecast: "/cz/predpoved-okresy", reports: "/cz/hlasenia" },
  AT: { forecast: "/at/predpoved-okresy", reports: "/at/hlasenia" },
  PL: { forecast: "/pl/predpoved-okresy", reports: "/pl/hlasenia" },
  HU: { forecast: "/hu/predpoved-okresy", reports: "/hu/hlasenia" },
};

export default function HomePage({ fixedCountry }: { fixedCountry?: CountryCode } = {}) {
  const t = useT();
  const [savedCountry, setCountry] = useHomeCountry();
  const country = fixedCountry ?? savedCountry;
  useEffect(() => {
    if (fixedCountry) setCountry(fixedCountry);
  }, [fixedCountry, setCountry]);
  const hero = HERO[country];

  return (
    <>
      <LiveStrip />
      <h1 className="sr-only">Severe Weather Slovakia — {t(`home.badge.${country}`)}</h1>
      <nav
        aria-label={t("home.subtitle")}
        className="mx-auto flex w-full max-w-7xl flex-wrap gap-2 px-4 pt-4 sm:px-6"
      >
        <Link
          to={hero.forecast}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-gradient-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          {t("home.cta.forecast")}
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          to={hero.reports}
          className="inline-flex min-h-11 items-center rounded-full border border-border bg-card/60 px-4 text-sm font-semibold text-foreground hover:bg-accent"
        >
          {t("home.cta.reports")}
        </Link>
      </nav>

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
  // Poradie podľa dôležitosti pre návštevníka: výstrahy, počasie u mňa, mapa, hlásenia, potom zvyšok.
  return (
    <>
      <ClientOnly fallback={null}>
        <StormForecastBanner />
      </ClientOnly>
      <StaleDataNotice />
      <HereNow />
      <HomeMyWeather />
      <ClientOnly fallback={<SectionSkeleton tall />}>
        <HomeTemperatureMap />
      </ClientOnly>
      <ClientOnly fallback={<SectionSkeleton tall />}>
        <Suspense fallback={<SectionSkeleton tall />}>
          <HomeReportsMap />
        </Suspense>
      </ClientOnly>
      <FlashNews />
      <ClientOnly fallback={null}>
        <HomeDayRecords />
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
