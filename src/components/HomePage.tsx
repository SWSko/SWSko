import SectionBoundary from "@/components/SectionBoundary";
import type { CountryCode } from "@/lib/countries";
import { Suspense, useEffect } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { ArrowRight, Snowflake } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import FlashNews from "@/components/FlashNews";
import StormForecastBanner from "@/components/StormForecastBanner";
import HomeDistrictCard from "@/components/HomeDistrictCard";
import HereNow from "@/components/HereNow";
import StaleDataNotice from "@/components/StaleDataNotice";
import HomeDistrictWarnings from "@/components/HomeDistrictWarnings";
import HomeDayRecords from "@/components/HomeDayRecords";
import HomeLatestArticles from "@/components/HomeLatestArticles";

import HomeTemperatureMap from "@/components/HomeTemperatureMap";
import HomeLatestForecast from "@/components/HomeLatestForecast";
import SetupReminder from "@/components/SetupReminder";
import SeasonalShortcuts from "@/components/SeasonalShortcuts";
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
  SK: { forecast: "/predpoved-okresy", reports: "/hlasenia" },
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
      <section className="sws-hero relative overflow-hidden bg-gradient-hero">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-2 px-4 py-5 text-center sm:px-6 sm:py-6">
          <span className="sws-hero-badge inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground backdrop-blur">
            <span className="h-1 w-1 animate-pulse rounded-full bg-primary" />
            {t(`home.badge.${country}`)}
          </span>
          <h1 className="max-w-4xl text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">
            Severe Weather <span className="text-gradient-primary">Slovakia</span>
          </h1>
          <p className="max-w-xl text-xs text-muted-foreground sm:text-sm">{t("home.subtitle")}</p>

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
            {country === "SK" ? (
              <Link
                to="/hlasenia"
                search={{ zobrazit: "sneh" } as never}
                className="sws-snow-btn inline-flex items-center gap-1.5 rounded-md border border-sky-400/50 bg-sky-400/10 px-3 py-1.5 text-xs font-semibold text-foreground backdrop-blur transition-colors hover:bg-sky-400/20"
              >
                <Snowflake className="h-3 w-3 text-sky-300" />
                {t("home.cta.snow")}
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      {country !== "SK" ? (
        <>
          <SectionBoundary>
            <FlashNews country={country} />
          </SectionBoundary>
          <ClientOnly fallback={<SectionSkeleton tall />}>
            <Suspense fallback={<SectionSkeleton tall />}>
              <SectionBoundary>
                <CountryHome country={country} />
              </SectionBoundary>
            </Suspense>
          </ClientOnly>
        </>
      ) : (
        <SectionBoundary>
          <SkHome />
        </SectionBoundary>
      )}
    </>
  );
}

function SkHome() {
  return (
    <>
      {/* „Tvoj okres“ navrchu – teraz, dnes, zajtra, zrážky na 2 h a upozornenia pre okres */}
      <ClientOnly fallback={<SectionSkeleton />}>
        <SectionBoundary>
          <HomeDistrictCard />
        </SectionBoundary>
      </ClientOnly>
      <ClientOnly fallback={null}>
        <SectionBoundary>
          <SetupReminder />
        </SectionBoundary>
      </ClientOnly>
      <ClientOnly fallback={null}>
        <SectionBoundary>
          <HomeDistrictWarnings />
        </SectionBoundary>
      </ClientOnly>
      <SectionBoundary>
        <FlashNews country="SK" />
      </SectionBoundary>
      <ClientOnly fallback={null}>
        <SectionBoundary>
          <StormForecastBanner />
        </SectionBoundary>
        <SectionBoundary>
          <StormForecastBanner kind="sneh" />
        </SectionBoundary>
      </ClientOnly>
      <SectionBoundary>
        <StaleDataNotice />
      </SectionBoundary>
      {/* dáta prídu zo servera spolu s HTML (routes/index.tsx) – bez poskakovania */}
      <SectionBoundary>
        <HomeTemperatureMap>
          <HomeLatestForecast />
        </HomeTemperatureMap>
      </SectionBoundary>
      {/* „Tu a teraz“ (poloha) a „Moje počasie“ (domovský okres) v jednej karte */}
      {/* na mobile je „Tu a teraz“ v spodnej lište (/tu-a-teraz) – na úvode šetríme miesto */}
      <div className="hidden sm:block">
        <SectionBoundary>
          <HereNow />
        </SectionBoundary>
      </div>
      <SeasonalShortcuts />
      <SectionBoundary>
        <HomeLatestArticles />
      </SectionBoundary>
      <SectionBoundary>
        <HomeDayRecords />
      </SectionBoundary>
      <ClientOnly fallback={<SectionSkeleton tall />}>
        <Suspense fallback={<SectionSkeleton tall />}>
          <SectionBoundary>
            <HomeReportsMap />
          </SectionBoundary>
        </Suspense>
      </ClientOnly>
      <ClientOnly fallback={<SectionSkeleton />}>
        <Suspense fallback={<SectionSkeleton />}>
          <SectionBoundary>
            <HomeFavoriteStations />
          </SectionBoundary>
        </Suspense>
      </ClientOnly>
      <ClientOnly fallback={<SectionSkeleton />}>
        <Suspense fallback={<SectionSkeleton />}>
          <SectionBoundary>
            <HomeSkyToday />
          </SectionBoundary>
        </Suspense>
      </ClientOnly>
    </>
  );
}
