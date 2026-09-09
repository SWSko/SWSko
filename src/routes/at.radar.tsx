import { useT } from "@/i18n";
import { createFileRoute, ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Radar as RadarIcon, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";

const AtRadarMap = lazyRetry(() => import("@/components/AtRadarMap"));

export const Route = createFileRoute("/at/radar")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/at/radar" },
      { title: "Zrážky v Rakúsku — INCA GeoSphere | SWS" },
      {
        name: "description",
        content: "Zrážkové pole INCA v rozlíšení 1 km nad Rakúskom, krok 15 minút. Dáta GeoSphere Austria.",
      },
      { property: "og:title", content: "Zrážky v Rakúsku — SWS" },
      { property: "og:description", content: "Zrážkové pole nad Rakúskom." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/at/radar" }],
  }),
  component: AtRadarPage,
});

function LoadingFallback() {
  return (
    <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function AtRadarPage() {
  const { t } = useT();
  usePageView("page", "at-radar");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="AT" />
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
            <RadarIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.at.radar.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("map.page.at.radar.intro")}{" "}
              <a
                href="https://data.hub.geosphere.at/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                GeoSphere Austria
              </a>
            </p>
          </div>
        </div>
      </header>

      <ClientOnly fallback={<LoadingFallback />}>
        <Suspense fallback={<LoadingFallback />}>
          <AtRadarMap />
        </Suspense>
      </ClientOnly>

      <div className="mt-4 rounded-xl border border-border bg-card/50 p-4">
        <p className="text-sm font-semibold">{t("map.page.at.radar.intensity")}</p>
        <ul className="mt-2 grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
          {[
            ["#2a94d6", "{t("map.page.at.radar.scale.light")}"],
            ["#48c45a", "{t("map.page.at.radar.scale.moderate")}"],
            ["#f2e23e", "{t("map.page.at.radar.scale.heavy")}"],
            ["#f4b028", "{t("map.page.at.radar.scale.intense")}"],
            ["#f26a20", "{t("map.page.at.radar.scale.shower")}"],
            ["#d61e3c", "{t("map.page.at.radar.scale.storm")}"],
            ["#a820c8", "{t("map.page.at.radar.scale.extreme")}"],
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
        {t("map.page.at.radar.note")}
      </p>

      <ShareButtons
        url={shareUrl}
        title={t("map.page.at.radar.title") + " — SWS"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
