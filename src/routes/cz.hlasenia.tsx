import { createFileRoute, useLocation } from "@tanstack/react-router";
import { Suspense } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import { MapPin, Loader2 } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import MapTabs from "@/components/MapTabs";
import ReportForm from "@/components/ReportForm";
import { Plus } from "lucide-react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const CzReportsMap = lazyRetry(() => import("@/components/CzReportsMap"));

export const Route = createFileRoute("/cz/hlasenia")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/cz/hlasenia" },
      { title: "Mapa hlásení počasia v Česku — SWS" },
      {
        name: "description",
        content:
          "Aktuálne hlásenia počasia z Česka na mape okresov. Búrky, dážď, vietor či krupobitie nahlásite priamo z mapy.",
      },
      { property: "og:title", content: "Mapa hlásení počasia v Česku — SWS" },
      { property: "og:description", content: "Aktuálne hlásenia počasia z Česka na mape." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/cz/hlasenia" }],
  }),
  component: CzReportsPage,
});

function CzReportsPage() {
  usePageView("page", "cz-hlasenia");
  const location = useLocation();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs country="CZ" />
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
          <MapPin className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hlásenia — Česko</h1>
          <p className="text-sm text-muted-foreground">
            Aktuálne hlásenia počasia z Česka za posledných 45 minút.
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
        <CzReportsMap />
      </Suspense>

      <ShareButtons
        url={`https://swsko.sk${location.pathname}`}
        title="Hlásenia počasia v Česku — SWS"
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
