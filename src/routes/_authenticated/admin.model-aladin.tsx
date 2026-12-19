import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { CloudRain, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { ALADIN_LAYERS, ALADIN_UPPER_LAYERS, adminLayers } from "@/lib/aladin";

const AladinMap = lazyRetry(() => import("@/components/AladinMap"));

/** Kópia verejného /model-aladin + výškové polia ALADIN (len pre adminov). */
export const Route = createFileRoute("/_authenticated/admin/model-aladin")({
  ssr: false,
  component: AdminAladinPage,
  head: () => ({
    meta: [
      { title: "Model ALADIN (rozšírený) | Administrácia SWS" },
      { property: "og:title", content: "Model ALADIN (rozšírený) | Administrácia SWS" },
      {
        property: "og:description",
        content: "Rozšírené mapy ALADIN 2,3 km a sťahovanie obrázkov pre zvolenú oblasť.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        name: "description",
        content:
          "Všetky vrstvy ALADIN ako na webe a navyše izotermy a rosný bod 2 m, prízemný vietor, nulová izoterma, strih vetra a indexy labilit.",
      },
    ],
  }),
});

const LAYERS = adminLayers(ALADIN_LAYERS, ALADIN_UPPER_LAYERS);

function Fallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:aspect-auto sm:h-[70dvh]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function AdminAladinPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CloudRain className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Model ALADIN 2,3 km (rozšírený)
          </h1>
          <p className="text-sm text-muted-foreground">
            Vrstvy ako na verejnom webe a navyše izotermy a rosný bod 2 m, prízemný vietor, nulová
            izoterma, strih vetra, indexy lability, CAPE/CIN, DCAPE, ECAPE a teplotné gradienty
          </p>
        </div>
      </header>
      <ClientOnly fallback={<Fallback />}>
        <Suspense fallback={<Fallback />}>
          <AladinMap
            extraManifestPath="aladin-upper/latest.json"
            layers={LAYERS}
            download
            countryBorders
            satelliteZoom
          />
        </Suspense>
      </ClientOnly>
      <p className="mt-4 text-xs text-muted-foreground">
        Dáta: ČHMÚ, model ALADIN (CC BY 4.0). Vrstvy z verejného webu sú po 1 h, výškové polia po 3
        h (môžu byť z iného behu – čas behu sa ukazuje pod časovou osou). Nulová izoterma = najvyšší
        prechod teploty cez 0 °C nad terénom; „pri zemi“ znamená mráz v celom stĺpci. Strih vetra =
        rozdiel vektorov vetra medzi 10 m nad zemou a 1, 3 alebo 6 km nad terénom (m/s; 10 m/s ≈ 20
        kt). Lifted index (mixed layer) = rozdiel teploty okolia a vzduchu s priemernou potenciálnou
        teplotou a vlhkosťou najnižších 50 hPa, zdvihnutého od povrchu do 500 hPa; Showalterov index
        to isté pre vzduch z 850 hPa (nad horami vyššími než hladina 850 hPa sa nezobrazuje).
        Záporné hodnoty = labilné ovzdušie, pod −4 silná labilita. WMAXSHEAR = √(2·CAPE) × strih 0–6
        km; nad ~500 m²/s² prostredie pre silné búrky, nad ~1000 pre nebezpečné. CAPE z ALADINu
        počíta s vzduchom pri zemi, preto môže vyjsť vyšší ako pri priemere vrstvy.
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        SB/ML/MU CAPE a CIN počítame sami z hladín 1000–200 hPa (virtuálna teplota, pseudoadiabata):
        SB = vzduch od povrchu, ML = priemer najnižších 50 hPa, MU = hladina s najvyššou θe v
        spodných 300 hPa. CIN = záporná plocha pod LFC hlavnej kladnej vrstvy, zobrazený len kde
        CAPE ≥ 50 J/kg. DCAPE = vzduch s najnižšou θe v spodných 400 hPa ochladený na teplotu
        mokrého teplomera a spúšťajúci sa vlhkoadiabaticky k zemi. ECAPE = CAPE znížená vťahovaním
        okolitého suchšieho vzduchu (Peters et al. 2023, z MU vzduchu a vetra 0–1 km voči pohybu
        pravej supercely). Teplotný gradient = pokles teploty na 1 km vo vrstve nad terénom (9,8
        °C/km = suchoadiabatický). Barby pri „MUCAPE + strih 0–6 km“ ukazujú vektor strihu v uzloch
        (krátke pierko 5 kt, dlhé 10 kt, trojuholník 50 kt); hustota sa mení s priblížením. Hladiny
        pod 700 hPa sú len 1000, 950, 925, 850 a 800 hPa, preto sú hodnoty mierne vyhladené oproti
        sondáži.
      </p>
    </div>
  );
}
