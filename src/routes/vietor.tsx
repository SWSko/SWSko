import { useT } from "@/i18n";
import WindHourImageExport from "@/components/WindHourImageExport";
import { useIsStaff } from "@/hooks/useIsStaff";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Wind, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapTabs from "@/components/MapTabs";
import ShareButtons from "@/components/ShareButtons";

const WindMap = lazyRetry(() => import("@/components/WindMap"));

export const Route = createFileRoute("/vietor")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/vietor" },
      { title: "Mapa vetra — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Namerané nárazy vetra zo staníc SHMÚ nad Slovenskom. Pri nárazoch nad 54 km/h vzniká automatické hlásenie a upozornenie.",
      },
      { property: "og:title", content: "Mapa vetra — SWS" },
      {
        property: "og:description",
        content: "Aktuálne nárazy vetra zo staníc SHMÚ nad Slovenskom.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/vietor" }],
  }),
  component: WindPage,
});

function WindPage() {
  const t = useT();
  usePageView("page", "vietor");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const { isAdmin } = useIsStaff();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs />
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Wind className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.wind.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("map.page.wind.intro")}
            </p>
          </div>
        </div>
      </div>

      {isAdmin ? (
        <div className="mb-4 flex justify-end">
          <WindHourImageExport />
        </div>
      ) : null}

      <Suspense
        fallback={
          <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <WindMap />
      </Suspense>

      <p className="mt-4 text-xs text-muted-foreground">
        {t("map.page.wind.note")}
      </p>

      <ShareButtons
        url={shareUrl}
        title={t("map.page.wind.title") + " — Severe Weather Slovakia"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
