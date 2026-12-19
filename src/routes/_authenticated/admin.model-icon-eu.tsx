import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { CloudRain, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import {
  ALADIN_UPPER_LAYERS,
  adminLayers,
  ICON_EU_EXTRA_LAYERS,
  ICON_EU_LAYERS,
  ICON_EU_MODEL_INFO,
} from "@/lib/aladin";

const AladinMap = lazyRetry(() => import("@/components/AladinMap"));

/** Kópia verejného /model-icon-eu + výškové polia ICON-EU (len pre adminov). */
export const Route = createFileRoute("/_authenticated/admin/model-icon-eu")({
  ssr: false,
  component: AdminIconEuPage,
  head: () => ({
    meta: [
      { title: "Model ICON-EU (rozšírený) | Administrácia SWS" },
      { property: "og:title", content: "Model ICON-EU (rozšírený) | Administrácia SWS" },
      {
        property: "og:description",
        content: "Rozšírené mapy ICON-EU 6,5 km a sťahovanie obrázkov pre zvolenú oblasť.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        name: "description",
        content:
          "Všetky vrstvy ICON-EU ako na webe a navyše izotermy a rosný bod 2 m, prízemný vietor, nulová izoterma, strih vetra, indexy lability, CAPE/CIN, DCAPE a ECAPE.",
      },
    ],
  }),
});

const LAYERS = adminLayers(ICON_EU_LAYERS, ICON_EU_EXTRA_LAYERS, ALADIN_UPPER_LAYERS);

function Fallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:aspect-auto sm:h-[70dvh]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function AdminIconEuPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CloudRain className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Model ICON-EU 6,5 km (rozšírený)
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
            manifestPath="icon-eu/latest.json"
            extraManifestPath="icon-eu-upper/latest.json"
            layers={LAYERS}
            model={ICON_EU_MODEL_INFO}
            download
            countryBorders
            satelliteZoom
          />
        </Suspense>
      </ClientOnly>
      <p className="mt-4 text-xs text-muted-foreground">
        Vrstvy navyše (priamo z ICON-EU): priemerný vietor 10 m so šípkami v uzloch; tlak
        prepočítaný na hladinu mora s izobarami po 4 hPa; hranica sneženia (kde chýba, sneží všade
        alebo nikde); nulová izoterma z modelu; teplota povrchu pôdy a ciest (≤ 0 °C pri mokrom
        povrchu = riziko poľadovice); oblačnosť nízka, stredná a vysoká; základňa oblačnosti nad
        terénom (do 200 m hmla a veľmi nízka oblačnosť); LPI = potenciál bleskov z konvekčnej schémy
        (max. za krok, nad ~5 J/kg búrky pravdepodobné); vrchol a základňa konvekčnej oblačnosti;
        konvekčné zrážky (prehánky a búrky) a ich podiel na celkových; simulovaný satelit = ako by
        model videl Meteosat (IR 10,8 µm a vodná para 6,2 µm); globálne žiarenie (priame +
        rozptýlené, priemer za krok – podklad pre fotovoltiku); zrážateľná voda (nad ~30 mm riziko
        intenzívnych zrážok); výška zmiešanej vrstvy (pod ~300 m slabý rozptyl znečistenia, smog).
        Denné maximá v predpovedi po okresoch berieme z maxima teploty za každý krok modelu
        (TMAX_2M); minimá z hodinových hodnôt (TMIN_2M vychádza podozrivo nízko).
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Dáta: Deutscher Wetterdienst, model ICON-EU (CC BY 4.0). DWD ho vydáva na natívnej
        trojuholníkovej mriežke (~6,5 km); pred výpočtom sa prevedie na pravidelnú mriežku 0,05°.
        Vrstvy z verejného webu sú do +78 h po 1 h a potom po 3 h, výškové polia po 3 h do +120 h
        (môžu byť z iného behu – čas behu sa ukazuje pod časovou osou). Nulová izoterma je priamo z
        modelu (HZEROCL). Izočiary s popisom hodnôt majú teploty, nárazy, gradienty, CAPE/CIN,
        strihy a indexy. Strih vetra = rozdiel vektorov vetra medzi 10 m nad zemou a 1, 3 alebo 6 km
        nad terénom (m/s; 10 m/s ≈ 20 kt). Lifted index (mixed layer) = rozdiel teploty okolia a
        vzduchu s priemernou potenciálnou teplotou a vlhkosťou najnižších 50 hPa, zdvihnutého od
        povrchu do 500 hPa; Showalterov index to isté pre vzduch z 850 hPa (nad horami vyššími než
        hladina 850 hPa sa nezobrazuje). Záporné hodnoty = labilné ovzdušie, pod −4 silná labilita.
        WMAXSHEAR = √(2·CAPE) × strih 0–6 km, kde CAPE je CAPE ML priamo z modelu; nad ~500 m²/s²
        prostredie pre silné búrky, nad ~1000 pre nebezpečné.
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        SB/ML/MU CAPE a CIN počítame sami rovnakými vzorcami ako pri ALADIN z hladín 1000–200 hPa
        (virtuálna teplota, pseudoadiabata): SB = vzduch od povrchu, ML = priemer najnižších 50 hPa,
        MU = hladina s najvyššou θe v spodných 300 hPa. CIN = záporná plocha pod LFC hlavnej kladnej
        vrstvy, zobrazený len kde CAPE ≥ 50 J/kg. DCAPE = vzduch s najnižšou θe v spodných 400 hPa
        ochladený na teplotu mokrého teplomera a spúšťajúci sa vlhkoadiabaticky k zemi. ECAPE = CAPE
        znížená vťahovaním okolitého suchšieho vzduchu (Peters et al. 2023, z MU vzduchu a vetra 0–1
        km voči pohybu pravej supercely). Teplotný gradient = pokles teploty na 1 km vo vrstve nad
        terénom (9,8 °C/km = suchoadiabatický). Barby pri „MUCAPE + strih 0–6 km“ ukazujú vektor
        strihu v uzloch (krátke pierko 5 kt, dlhé 10 kt, trojuholník 50 kt). Hladiny pod 700 hPa sú
        1000, 950, 925, 900, 875, 850, 825, 800 a 775 hPa – profil je hustejší ako pri ALADIN,
        mriežka je však hrubšia.
      </p>
    </div>
  );
}
