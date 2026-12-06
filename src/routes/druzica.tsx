import { createFileRoute, ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { Loader2, Satellite } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";

const SatelliteMap = lazyRetry(() => import("@/components/SatelliteMap"));

const TITLE = "Družica — snímky Meteosat nad Slovenskom | Severe Weather Slovakia";
const DESCRIPTION =
  "Aktuálne družicové snímky Meteosat (EUMETSAT) nad Slovenskom a okolím: farebný, infračervený a búrkový pohľad s animáciou za 2 hodiny.";

export const Route = createFileRoute("/druzica")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/druzica" },
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Družica — SWS" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/druzica" }],
  }),
  component: SatellitePage,
});

function LoadingFallback() {
  return (
    <div className="flex aspect-[4/3] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:aspect-[2/1]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function SatellitePage() {
  usePageView("page", "druzica");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <Satellite className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Družica</h1>
          <p className="text-sm text-muted-foreground">
            Snímky Meteosat nad Slovenskom a okolím za posledné 2 hodiny · dáta{" "}
            <a
              href="https://view.eumetsat.int"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              EUMETSAT
            </a>
          </p>
        </div>
      </header>

      <ClientOnly fallback={<LoadingFallback />}>
        <Suspense fallback={<LoadingFallback />}>
          <SatelliteMap />
        </Suspense>
      </ClientOnly>

      <p className="mt-4 text-xs text-muted-foreground">
        Snímky sú k dispozícii približne 10–20 minút po nasnímaní. Družica vidí vrch oblačnosti –
        kde naozaj prší, ukáže radar. © EUMETSAT.
      </p>

      <ShareButtons url={shareUrl} title="Družica — Severe Weather Slovakia" variant="compact" className="mt-4 justify-start" />
    </div>
  );
}
