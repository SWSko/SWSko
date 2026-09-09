import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { Zap, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";

const CzLightningMap = lazyRetry(() => import("@/components/CzLightningMap"));

export const Route = createFileRoute("/cz/blesky")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/cz/blesky" },
      { title: "Mapa bleskov v Česku — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Živá mapa bleskových výbojov nad Českom podľa okresov. Búrkové okresy sa zvýraznia pri 5 výbojoch za 15 minút.",
      },
      { property: "og:title", content: "Mapa bleskov v Česku — SWS" },
      { property: "og:description", content: "Živé bleskové výboje nad Českom." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/cz/blesky" }],
  }),
  component: CzLightningPage,
});

function CzLightningPage() {
  usePageView("page", "cz-blesky");
  const location = useLocation();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="CZ" />
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-yellow-400/15 text-yellow-400">
          <Zap className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Mapa bleskov — Česko
          </h1>
          <p className="text-sm text-muted-foreground">
            Živé výboje zo siete Blitzortung za posledných 15 minút.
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
        <CzLightningMap />
      </Suspense>

      <p className="mt-4 text-xs text-muted-foreground">
        Výboje sa zobrazujú živo, kým máte stránku otvorenú. Dáta majú orientačný charakter.
      </p>

      <ShareButtons
        url={`https://swsko.sk${location.pathname}`}
        title="Mapa bleskov v Česku — SWS"
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
