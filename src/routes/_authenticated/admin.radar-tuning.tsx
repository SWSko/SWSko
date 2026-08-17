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

/** Prepínač zdroja radaru pre celú stránku (verejné zobrazenie). */
function RadarSourceSwitch() {
  const [source, setSource] = useState<RadarSource>("shmu");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetchRadarSource().then((s) => {
      setSource(s);
      setLoading(false);
    });
  }, []);

  const change = async (next: RadarSource) => {
    setBusy(true);
    try {
      await saveRadarSource(next);
      setSource(next);
      toast.success(
        next === "shmu"
          ? "Radar zobrazuje mozaiku SHMÚ na mape okresov."
          : "Radar prepnutý na záložný RainViewer.",
      );
    } catch {
      toast.error("Nastavenie sa nepodarilo uložiť.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card/60 p-4">
      <h2 className="text-sm font-semibold">Zdroj radaru na stránke /radar</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Predvolene sa zobrazuje radar SHMÚ na našej statickej mape okresov. RainViewer je len
        záložné riešenie pri výpadku dát SHMÚ.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(["shmu", "rainviewer"] as const).map((opt) => (
          <Button
            key={opt}
            size="sm"
            disabled={loading || busy}
            variant={source === opt ? "default" : "outline"}
            onClick={() => void change(opt)}
          >
            {opt === "shmu" ? "SHMÚ (naša mapa)" : "RainViewer (záloha)"}
          </Button>
        ))}
      </div>
    </div>
  );
}
