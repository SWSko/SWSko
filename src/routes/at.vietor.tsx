import { useT } from "@/i18n";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Wind, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import CountryImageExport from "@/components/CountryImageExport";
import { useIsStaff } from "@/hooks/useIsStaff";
import MapTabs from "@/components/MapTabs";
import ShareButtons from "@/components/ShareButtons";

const CountryWindMap = lazyRetry(() => import("@/components/CountryWindMap"));

export const Route = createFileRoute("/at/vietor")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/at/vietor" },
      { title: "Mapa vetra v Rakúsku — SWS" },
      {
        name: "description",
        content:
          "Namerané nárazy vetra na staniciach GeoSphere Austria nad Rakúskom, obnova každých 30 minút.",
      },
      { property: "og:title", content: "Mapa vetra v Rakúsku — SWS" },
      { property: "og:description", content: "Nárazy vetra zo staníc GeoSphere nad Rakúskom." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/at/vietor" }],
  }),
  component: AtWindPage,
});

function AtWindPage() {
  const { t } = useT();
  usePageView("page", "at-vietor");
  const { isAdmin } = useIsStaff();
  const location = useLocation();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="AT" />
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Wind className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.at.wind.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("map.page.at.wind.intro")}
          </p>
        </div>
      </header>

      {isAdmin ? (
        <div className="mb-4 flex justify-end">
          <CountryImageExport country="AT" kind="vietor" />
        </div>
      ) : null}

      <Suspense
        fallback={
          <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl border border-border bg-card/40">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <CountryWindMap country="AT" />
      </Suspense>

      <ShareButtons
        url={`https://swsko.sk${location.pathname}`}
        title={t("map.page.at.wind.title") + " — SWS"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
