import { useT } from "@/i18n";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Zap, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import MapTabs from "@/components/MapTabs";
import ShareButtons from "@/components/ShareButtons";

const LightningMap = lazyRetry(() => import("@/components/LightningMap"));

export const Route = createFileRoute("/blesky")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/blesky" },
      { title: "Mapa bleskov — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Živá mapa bleskových výbojov nad Slovenskom podľa okresov. Pri 5 výbojoch v okrese za 15 minút vzniká hlásenie o búrke.",
      },
      { property: "og:title", content: "Mapa bleskov — SWS" },
      {
        property: "og:description",
        content: "Živé bleskové výboje nad Slovenskom a detekcia búrok.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/blesky" }],
  }),
  component: LightningPage,
});

function LightningPage() {
  const { t } = useT();
  usePageView("page", "blesky");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs />
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-yellow-400/15 text-yellow-400">
            <Zap className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("map.page.lightning.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("map.page.lightning.intro")}
            </p>
          </div>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <LightningMap />
      </Suspense>

      <p className="mt-4 text-xs text-muted-foreground">
        Ak sa v jednom okrese vyskytne 5 alebo viac výbojov za 15 minút, vzniká hlásenie o búrke,
        ktoré nájdete v sekcii Hlásenia. Dáta poskytuje komunitná sieť Blitzortung.org a majú
        orientačný charakter.
      </p>

      <ShareButtons
        url={shareUrl}
        title={t("map.page.lightning.title") + " — Severe Weather Slovakia"}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
