import { createFileRoute, ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Radar as RadarIcon, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";
import { useRadarSource } from "@/lib/site-settings";

/** Záložné zobrazenie (RainViewer) – zapína sa iba v administrácii. */
const RadarMap = lazyRetry(() => import("@/components/RadarMap"));
const RadarStaticMap = lazyRetry(() => import("@/components/RadarStaticMap"));

export const Route = createFileRoute("/radar")({
  ssr: false,
  head: () => ({
    meta: [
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
    links: [{ rel: "canonical", href: "/radar" }],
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
  usePageView("page", "radar");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const { source } = useRadarSource();
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-8">
        <div className="flex items-start gap-4">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
            <RadarIcon className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Radar zrážok</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Živá animácia zrážok nad Slovenskom · dáta{" "}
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

      <MapTabs />

      <ClientOnly fallback={<LoadingFallback />}>
        <Suspense fallback={<LoadingFallback />}>
          {source === "rainviewer" ? <RadarMap /> : <RadarStaticMap />}
        </Suspense>
      </ClientOnly>

      <p className="mt-4 text-xs text-muted-foreground">
        Radarová animácia zobrazuje pohyb zrážkových pásov nad Slovenskom. Zdrojom je radarová
        mozaika SHMÚ (opendata, 5-minútový krok). Dáta majú orientačný charakter.
      </p>

      <p className="mt-2 text-xs text-muted-foreground">
        <a href="/widget/radar" className="text-primary hover:underline">
          Widget na celú obrazovku
        </a>{" "}
        — radar bez menu, vhodný na telefón či tablet v aute alebo na vloženie do iného webu.
        Voliteľne <code>?anim=1</code> (animácia), <code>?ui=0</code> (čistý obraz),{" "}
        <code>?dark=1</code> (tmavý podklad).
      </p>

      <ShareButtons
        url={shareUrl}
        title="Radar zrážok — Severe Weather Slovakia"
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}

