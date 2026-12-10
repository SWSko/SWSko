import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { Layers, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { ALADIN_UPPER_LAYERS } from "@/lib/aladin";

const UpperTempMap = lazyRetry(() => import("@/components/UpperTempMap"));
const AladinMap = lazyRetry(() => import("@/components/AladinMap"));

/** Kópia verejných /vyskove-mapy + výškové polia ALADIN (len pre adminov). */
export const Route = createFileRoute("/_authenticated/admin/vyskove-mapy")({
  ssr: false,
  component: AdminUpperMapsPage,
  head: () => ({
    meta: [
      { title: "Výškové mapy + ALADIN | Administrácia SWS" },
      {
        name: "description",
        content:
          "Výškové mapy, T850, geopotenciál 850 hPa, nulová izoterma a strih vetra z modelu ALADIN.",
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
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Výškové mapy + ALADIN
          </h1>
          <p className="text-sm text-muted-foreground">
            Verejné výškové mapy (GFS, ECMWF, ICON) a navyše výškové polia modelu ALADIN 2,3 km
          </p>
        </div>
      </header>

      <section>
        <h2 className="mb-3 text-lg font-semibold">ALADIN 2,3 km – výškové polia</h2>
        <ClientOnly fallback={<Fallback />}>
          <Suspense fallback={<Fallback />}>
            <AladinMap manifestPath="aladin-upper/latest.json" layers={ALADIN_UPPER_LAYERS} />
          </Suspense>
        </ClientOnly>
        <p className="mt-3 text-xs text-muted-foreground">
          Po 3 h z behu ALADIN (ČHMÚ). Nulová izoterma = najvyšší prechod teploty cez 0 °C nad
          terénom; „pri zemi“ znamená mráz v celom stĺpci. Strih vetra = rozdiel vektorov vetra
          medzi 10 m nad zemou a 1, 3 alebo 6 km nad terénom (m/s; 10 m/s ≈ 20 kt).
        </p>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-lg font-semibold">Výškové mapy Európy</h2>
        <ClientOnly fallback={<Fallback />}>
          <Suspense fallback={<Fallback />}>
            <UpperTempMap />
          </Suspense>
        </ClientOnly>
        <p className="mt-4 text-xs text-muted-foreground">
          Dáta: NOAA GFS (NOMADS), ECMWF IFS open data (CC BY 4.0) a DWD ICON (geoserver DWD). Mapy
          sa obnovujú po každom behu modelu. Mriežka 1° je prehľadová, nejde o natívne rozlíšenie
          modelov. Geopotenciál hladiny je v dekametroch (dam), tlak pri zemi je prepočítaný na
          hladinu mora. Časová os siaha do +84 h od behu modelu.
        </p>
      </section>
    </div>
  );
}
