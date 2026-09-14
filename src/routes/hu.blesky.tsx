import { useT } from "@/i18n";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Zap, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";

const CountryLightningMap = lazyRetry(() => import("@/components/CountryLightningMap"));

export const Route = createFileRoute("/hu/blesky")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/hu/blesky" },
      { title: "Mapa bleskov v Maďarsku — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Živá mapa bleskových výbojov nad Maďarskom podľa okresov. Búrkové okresy sa zvýraznia pri 5 výbojoch za 15 minút.",
      },
      { property: "og:title", content: "Mapa bleskov v Maďarsku — SWS" },
      { property: "og:description", content: "Živé bleskové výboje nad Maďarskom." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/hu/blesky" }],
  }),
  component: HuLightningPage,
});

function HuLightningPage() {
  const t = useT();
  usePageView("page", "hu-blesky");
  const location = useLocation();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="HU" />
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-yellow-400/15 text-yellow-400">
          <Zap className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.hu.lightning.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("map.page.lightning.intro")}
          </p>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl border border-border bg-card/40">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <CountryLightningMap country="HU" />
      </Suspense>

      <p className="mt-4 text-xs text-muted-foreground">
        {t("map.page.hu.lightning.note")}
      </p>

      <ShareButtons
        url={`https://swsko.sk${location.pathname}`}
        title={t("map.page.hu.lightning.title") + " — SWS"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
