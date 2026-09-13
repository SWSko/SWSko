import { useT } from "@/i18n";
import { createFileRoute, ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Radar as RadarIcon, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";
import RadarScale from "@/components/RadarScale";
import ScopedMapSection from "@/components/maps/ScopedMapSection";
import { useRadarSource } from "@/lib/site-settings";

/** Záložné zobrazenie (RainViewer) – zapína sa iba v administrácii. */
const RadarMap = lazyRetry(() => import("@/components/RadarMap"));
const RadarStaticMap = lazyRetry(() => import("@/components/RadarStaticMap"));

export const Route = createFileRoute("/radar")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/radar" },
      { title: "Radar zrážok — Severe Weather Slovakia" },
      {
        name: "description",
        content: "Živý radar zrážok a animácia pohybu búrok nad Slovenskom. Dáta SHMÚ.",
      },
      { property: "og:title", content: "Radar zrážok — SWS" },
      {
        property: "og:description",
        content: "Živý radar zrážok nad Slovenskom.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/radar" }],
  }),
  component: RadarPage,
});

function LoadingFallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function RadarPage() {
  const t = useT();
  usePageView("page", "radar");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const { source } = useRadarSource();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs />
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
            <RadarIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.radar.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("map.page.radar.intro")}{" "}
              <a
                href="https://opendata.shmu.sk/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                SHMÚ
              </a>
            </p>
          </div>
        </div>
      </header>

      <ScopedMapSection
        focus="radar"
        skView={
          <ClientOnly fallback={<LoadingFallback />}>
            <Suspense fallback={<LoadingFallback />}>
              {source === "rainviewer" ? <RadarMap /> : <RadarStaticMap />}
            </Suspense>
          </ClientOnly>
        }
      />

      <RadarScale className="mt-4" />

      <p className="mt-4 text-xs text-muted-foreground">{t("map.page.radar.note")}</p>

      <p className="mt-2 text-xs text-muted-foreground">
        <a href="/widget/radar" className="text-primary hover:underline">
          {t("map.page.radar.widgetLink")}
        </a>{" "}
        — radar bez menu, vhodný na telefón či tablet v aute alebo na vloženie do iného webu.
        Voliteľne <code>?anim=1</code> (animácia), <code>?ui=0</code> (čistý obraz),{" "}
        <code>?dark=1</code> (tmavý podklad).
      </p>

      <ShareButtons
        url={shareUrl}
        title={t("map.page.radar.title") + " — Severe Weather Slovakia"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}

