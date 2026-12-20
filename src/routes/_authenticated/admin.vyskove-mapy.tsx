import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { Layers, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";

const UpperTempMap = lazyRetry(() => import("@/components/UpperTempMap"));

/** Kópia verejných /vyskove-mapy (GFS, ECMWF, ICON) pre adminov. ALADIN je v /admin/model-aladin. */
export const Route = createFileRoute("/_authenticated/admin/vyskove-mapy")({
  ssr: false,
  component: AdminUpperMapsPage,
  head: () => ({
    meta: [
      { title: "Výškové mapy | Administrácia SWS" },
      {
        name: "description",
        content: "Teplota a geopotenciál v 850, 700 a 500 hPa nad Európou (GFS, ECMWF, ICON).",
      },
    ],
  }),
});

function Fallback() {
  return (
    <div className="flex aspect-[16/10] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function AdminUpperMapsPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <Layers className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Výškové mapy</h1>
          <p className="text-sm text-muted-foreground">
            Teplota, geopotenciál a tlak pri zemi nad Európou · GFS, ECMWF a ICON
          </p>
        </div>
      </header>
      <ClientOnly fallback={<Fallback />}>
        <Suspense fallback={<Fallback />}>
          <UpperTempMap />
        </Suspense>
      </ClientOnly>
      <p className="mt-4 text-xs text-muted-foreground">
        Dáta: NOAA GFS (NOMADS), ECMWF IFS open data (CC BY 4.0) a DWD ICON (geoserver DWD). Mapy sa
        obnovujú po každom behu modelu. Mriežka 1° je prehľadová, nejde o natívne rozlíšenie
        modelov. Geopotenciál hladiny je v dekametroch (dam), tlak pri zemi je prepočítaný na
        hladinu mora. Časová os siaha do +180 h od behu modelu.
      </p>
    </div>
  );
}
