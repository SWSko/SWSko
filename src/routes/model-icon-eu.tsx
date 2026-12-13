import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { CloudLightning, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { usePageView } from "@/components/ViewCounter";
import { ICON_EU_LAYERS, ICON_EU_MODEL_INFO } from "@/lib/aladin";

const AladinMap = lazyRetry(() => import("@/components/AladinMap"));

export const Route = createFileRoute("/model-icon-eu")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Model ICON-EU 6,5 km — zrážky, búrky, vietor a sneh | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Mapy predpovede modelu ICON-EU (DWD) nad Slovenskom na 5 dní: zrážky, typ zrážok, CAPE, nárazy vetra, teplota, nový sneh, snehová pokrývka a oblačnosť.",
      },
      { property: "og:title", content: "Model ICON-EU 6,5 km — SWS" },
      {
        property: "og:description",
        content: "Predpoveď modelu ICON-EU nad Slovenskom na 5 dní.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/model-icon-eu" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/model-icon-eu" }],
  }),
  component: IconEuPage,
});

function Fallback() {
  return (
    <div className="flex h-[62dvh] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:h-[70dvh]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function IconEuPage() {
  usePageView("page", "model-icon-eu");
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CloudLightning className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Model ICON-EU 6,5 km
          </h1>
          <p className="text-sm text-muted-foreground">
            Predpoveď nad Slovenskom na 5 dní · zrážky, búrky, vietor, teplota a sneh
          </p>
        </div>
      </header>
      <ClientOnly fallback={<Fallback />}>
        <Suspense fallback={<Fallback />}>
          <AladinMap
            manifestPath="icon-eu/latest.json"
            layers={ICON_EU_LAYERS}
            model={ICON_EU_MODEL_INFO}
          />
        </Suspense>
      </ClientOnly>
      <p className="mt-4 text-xs text-muted-foreground">
        Dáta: numerický model ICON-EU Nemeckej meteorologickej služby (Deutscher Wetterdienst,
        opendata.dwd.de, CC BY 4.0), rozlíšenie približne 6,5 km. Mapy sa obnovujú 4× denne po
        každom behu modelu (00, 06, 12 a 18 UTC). Do +78 h sú po hodine, potom po 3 h – zrážky za
        hodinu sú vtedy priemer z 3 hodín. Typ zrážok vychádza z kódu počasia modelu. Nový sneh je
        prepočet 1 mm vody ≈ 1 cm snehu. Ide o výstup modelu, nie o pozorovanie.
      </p>
    </div>
  );
}
