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

export const Route = createFileRoute("/hu/vietor")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/hu/vietor" },
      { title: "Mapa vetra v Maďarsku — SWS" },
      {
        name: "description",
        content:
          "Namerané nárazy vetra na staniciach HungaroMet nad Maďarskom, obnova každých 30 minút.",
      },
      { property: "og:title", content: "Mapa vetra v Maďarsku — SWS" },
      { property: "og:description", content: "Nárazy vetra zo staníc HungaroMet nad Maďarskom." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/hu/vietor" }],
  }),
  component: HuWindPage,
});

function HuWindPage() {
  const t = useT();
  usePageView("page", "hu-vietor");
  const { isAdmin } = useIsStaff();
  const location = useLocation();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="HU" />
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Wind className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.hu.wind.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("map.page.hu.wind.intro")}
          </p>
        </div>
      </header>

      {isAdmin ? (
        <div className="mb-4 flex justify-end">
          <CountryImageExport country="HU" kind="vietor" />
        </div>
      ) : null}

      <Suspense
        fallback={
          <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl border border-border bg-card/40">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <CountryWindMap country="HU" />
      </Suspense>

      <ShareButtons
        url={`https://swsko.sk${location.pathname}`}
        title={t("map.page.hu.wind.title") + " — SWS"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
