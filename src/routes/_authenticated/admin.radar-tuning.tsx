import { createFileRoute, Link } from "@tanstack/react-router";
import { Suspense, lazy, useEffect, useState } from "react";
import { ArrowLeftIcon, RadarIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { fetchRadarSource, saveRadarSource, type RadarSource } from "@/lib/site-settings";

const RadarTuningPanel = lazy(() => import("@/components/RadarTuningPanel"));

export const Route = createFileRoute("/_authenticated/admin/radar-tuning")({
  component: RadarTuningPage,
  head: () => ({
    meta: [
      { title: "Doladenie radaru | Administrácia" },
      {
        name: "description",
        content: "Live doladenie prahov radarových zrážok na mape.",
      },
    ],
  }),
});

function RadarTuningPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <Link
        to="/admin"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Späť do administrácie
      </Link>

      <header className="mt-4 flex items-start gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground">
          <RadarIcon className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Doladenie radaru</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Uprav prahy klasifikácie zrážok a sleduj, ako sa zmení zobrazenie na mape.
          </p>
        </div>
      </header>

      <div className="mt-6">
        <RadarSourceSwitch />
      </div>

      <div className="mt-6">
        <Suspense
          fallback={
            <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          }
        >
          <RadarTuningPanel />
        </Suspense>
      </div>
    </div>
  );
}
