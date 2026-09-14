import { useT } from "@/i18n";
import { createFileRoute, ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Radar as RadarIcon, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";

const CountryRadarMap = lazyRetry(() => import("@/components/CountryRadarMap"));

export const Route = createFileRoute("/hu/radar")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/hu/radar" },
      { title: "Zrážky v Maďarsku — radar OPERA | SWS" },
      {
        name: "description",
        content: "Európska radarová mozaika OPERA nad Maďarskom, krok 15 minút. Dáta EUMETNET OPERA / MeteoGate.",
      },
      { property: "og:title", content: "Zrážky v Maďarsku — SWS" },
      { property: "og:description", content: "Zrážkové pole nad Maďarskom." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/hu/radar" }],
  }),
  component: HuRadarPage,
});

function LoadingFallback() {
  return (
    <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function HuRadarPage() {
  const t = useT();
  usePageView("page", "hu-radar");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="HU" />
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
            <RadarIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.hu.radar.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("map.page.hu.radar.intro")}{" "}
              <a
                href="https://www.eumetnet.eu/activities/observations-programme/current-activities/opera/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                EUMETNET OPERA
              </a>
            </p>
          </div>
        </div>
      </header>

      <ClientOnly fallback={<LoadingFallback />}>
        <Suspense fallback={<LoadingFallback />}>
          <CountryRadarMap country="HU" />
        </Suspense>
      </ClientOnly>

      <div className="mt-4 rounded-xl border border-border bg-card/50 p-4">
        <p className="text-sm font-semibold">{t("map.page.hu.radar.intensity")}</p>
        <ul className="mt-2 grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
          {[
            ["#2a94d6", t("map.page.hu.radar.scale.light")],
            ["#48c45a", t("map.page.hu.radar.scale.moderate")],
            ["#f2e23e", t("map.page.hu.radar.scale.heavy")],
            ["#f4b028", t("map.page.hu.radar.scale.intense")],
            ["#f26a20", t("map.page.hu.radar.scale.shower")],
            ["#d61e3c", t("map.page.hu.radar.scale.storm")],
            ["#a820c8", t("map.page.hu.radar.scale.extreme")],
          ].map(([color, label]) => (
            <li key={label} className="flex items-center gap-2">
              <span
                className="h-3 w-3 shrink-0 rounded-sm"
                style={{ backgroundColor: color }}
              />
              {label}
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        {t("map.page.hu.radar.note")}
      </p>

      <ShareButtons
        url={shareUrl}
        title={t("map.page.hu.radar.title") + " — SWS"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
