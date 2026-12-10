import { useT } from "@/i18n";
import { createFileRoute, ClientOnly, useLocation, useNavigate } from "@tanstack/react-router";
import { MapAreaToggle } from "@/components/MapAreaToggle";
import { useMapArea } from "@/lib/map-area";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Radar as RadarIcon, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import RadarScale from "@/components/RadarScale";

/** Celoeurópsky radarový kompozit OPERA (EUMETNET / MeteoGate). */
const EuroRadarMap = lazyRetry(() => import("@/components/EuroRadarMap"));

export const Route = createFileRoute("/radar-europa")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/radar-europa" },
      { title: "Radar Európa — zrážky nad celou Európou | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Európsky radar OPERA na detailnej satelitnej mape s izobarami modelu DWD ICON.",
      },
      { property: "og:title", content: "Radar Európa — SWS" },
      {
        property: "og:description",
        content: "Európsky radar OPERA na satelitnom podklade s izobarami tlaku vzduchu.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/radar-europa" }],
  }),
  component: EuroRadarPage,
});

function LoadingFallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function EuroRadarPage() {
  const t = useT();
  usePageView("page", "radar-europa");
  const location = useLocation();
  const navigate = useNavigate();
  const [area, setArea] = useMapArea();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
            <RadarIcon className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {t("map.page.euroRadar.title")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("map.page.euroRadar.intro")}{" "}
              <a
                href="https://eumetnet.github.io/openradardata-documentation/"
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

      {/* výrez ako na stránke Radar – Slovensko / okolie vedú späť na /radar */}
      <MapAreaToggle
        area={area}
        onChange={(a) => {
          setArea(a);
          void navigate({ to: "/radar" });
        }}
        extra={{ label: "Európa", active: true, onSelect: () => {} }}
      />
      <ClientOnly fallback={<LoadingFallback />}>
        <Suspense fallback={<LoadingFallback />}>
          <EuroRadarMap />
        </Suspense>
      </ClientOnly>

      <RadarScale className="mt-4" />

      <p className="mt-4 text-xs text-muted-foreground">{t("map.page.euroRadar.note")}</p>

      <ShareButtons
        url={shareUrl}
        title={t("map.page.euroRadar.title") + " — Severe Weather Slovakia"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
