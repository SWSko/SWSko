import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { CloudSun, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { ALADIN_UPPER_LAYERS, adminLayers, ECMWF_MODEL_INFO } from "@/lib/aladin";

const AladinMap = lazyRetry(() => import("@/components/AladinMap"));

/** Výškové polia ECMWF IFS (open data) na 7,5 dňa – len pre adminov. */
export const Route = createFileRoute("/_authenticated/admin/model-ecmwf")({
  ssr: false,
  component: AdminEcmwfPage,
  head: () => ({
    meta: [
      { title: "Model ECMWF IFS (výškové polia) | Administrácia SWS" },
      {
        name: "description",
        content:
          "Výškové polia modelu ECMWF IFS na 7,5 dňa: strih vetra, nulová izoterma, indexy lability, CAPE/CIN, DCAPE a ECAPE.",
      },
    ],
  }),
});

const LAYERS = adminLayers(ALADIN_UPPER_LAYERS);

function Fallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:aspect-auto sm:h-[70dvh]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function AdminEcmwfPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CloudSun className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Model ECMWF IFS 0,25° (výškové polia)
          </h1>
          <p className="text-sm text-muted-foreground">
            Behy 00 a 12 UTC na 7,5 dňa: po 3 h do +144 h, potom po 6 h do +180 h · strih vetra,
            nulová izoterma, indexy lability, CAPE/CIN, DCAPE, ECAPE, teplota a rosný bod 2 m
          </p>
        </div>
      </header>
      <ClientOnly fallback={<Fallback />}>
        <Suspense fallback={<Fallback />}>
          <AladinMap
            manifestPath="ecmwf-upper/latest.json"
            layers={LAYERS}
            model={ECMWF_MODEL_INFO}
            download
            countryBorders
            satelliteZoom
          />
        </Suspense>
      </ClientOnly>
      <p className="mt-4 text-xs text-muted-foreground">
        Dáta: ECMWF, model IFS – open data (CC BY 4.0), pravidelná mriežka 0,25° (~25 km). Vzorce sú
        rovnaké ako pri ALADIN a ICON-EU. Open data majú hladiny 1000, 925, 850, 700, 600, 500, 400,
        300, 250 a 200 hPa – chýbajú 950, 900 a 800 hPa, preto sú CAPE/CIN, lifted index a strih v
        spodnej vrstve hrubšie ako pri ALADIN a ICON-EU a hodia sa skôr na výhľad, kde sa na
        niekoľko dní dopredu tvoria podmienky pre búrky. WMAXSHEAR počítame z MUCAPE priamo z
        modelu. Nulová izoterma je z hladín (najvyšší prechod cez 0 °C). Ak ešte nie je spracovaný
        žiadny beh, mapa sa nenačíta.
      </p>
    </div>
  );
}
