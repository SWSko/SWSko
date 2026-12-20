import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { Layers, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { usePageView } from "@/components/ViewCounter";

const UpperTempMap = lazyRetry(() => import("@/components/UpperTempMap"));

export const Route = createFileRoute("/vyskove-mapy")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Výškové mapy — teplota 850, 700 a 500 hPa | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Predpoveď teploty a geopotenciálu v hladinách 850, 700 a 500 hPa a tlaku pri zemi nad Európou z modelov GFS, ECMWF a ICON.",
      },
      { property: "og:title", content: "Výškové mapy Európy — SWS" },
      {
        property: "og:description",
        content:
          "Teplota a geopotenciál v 850, 700 a 500 hPa nad Európou podľa modelov GFS, ECMWF a ICON.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/vyskove-mapy" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/vyskove-mapy" }],
  }),
  component: UpperMapsPage,
});

function Fallback() {
  return (
    <div className="flex aspect-[16/10] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function UpperMapsPage() {
  usePageView("page", "vyskove-mapy");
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
        Dáta: NOAA GFS (NOMADS), ECMWF IFS open data (CC BY 4.0) a DWD ICON (open data DWD). Mapy sa
        obnovujú po každom behu modelu. Polia sú na mriežke 0,5° (GFS a ECMWF priamo body modelu,
        ICON interpolovaný z natívnej siete); plochy aj izolínie sa počítajú zo spojitých hodnôt.
        Geopotenciál hladiny je v dekametroch (dam), tlak pri zemi je prepočítaný na hladinu mora.
        Časová os siaha do +180 h od behu modelu.
      </p>
    </div>
  );
}
