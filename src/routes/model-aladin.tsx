import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";
import { CloudLightning, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { usePageView } from "@/components/ViewCounter";

const AladinMap = lazyRetry(() => import("@/components/AladinMap"));

export const Route = createFileRoute("/model-aladin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Model ALADIN 2,3 km — zrážky, búrky, vietor a sneh | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Mapy predpovede modelu ALADIN (ČHMÚ) v rozlíšení 2,3 km nad Slovenskom: simulovaný radar, zrážky, typ zrážok, CAPE, nárazy vetra, teplota, nový sneh a oblačnosť.",
      },
      { property: "og:title", content: "Model ALADIN 2,3 km — SWS" },
      {
        property: "og:description",
        content: "Hodinová predpoveď modelu ALADIN nad Slovenskom na 3 dni.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/model-aladin" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/model-aladin" }],
  }),
  component: AladinPage,
});

function Fallback() {
  return (
    <div className="flex h-[62dvh] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:h-[70dvh]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function AladinPage() {
  usePageView("page", "model-aladin");
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CloudLightning className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Model ALADIN 2,3 km</h1>
          <p className="text-sm text-muted-foreground">
            Hodinová predpoveď nad Slovenskom · zrážky, búrky, vietor, teplota a sneh
          </p>
        </div>
      </header>
      <ClientOnly fallback={<Fallback />}>
        <Suspense fallback={<Fallback />}>
          <AladinMap />
        </Suspense>
      </ClientOnly>
      <p className="mt-4 text-xs text-muted-foreground">
        Dáta: numerický model ALADIN Českého hydrometeorologického ústavu (opendata.chmi.cz, CC BY
        4.0), rozlíšenie 2,3 km. Mapy sa obnovujú 4× denne po každom behu modelu (00, 06, 12 a 18
        UTC). Simulovaný radar ukazuje najvyššiu intenzitu zrážok počas hodiny. Nový sneh je
        prepočet 1 mm vody ≈ 1 cm snehu, snehová pokrývka je odhad z vodnej hodnoty snehu. Ide o
        výstup modelu, nie o pozorovanie.
      </p>
    </div>
  );
}
