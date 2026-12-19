import { createFileRoute, ClientOnly, useNavigate } from "@tanstack/react-router";
import { Suspense } from "react";
import { CloudLightning, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { usePageView } from "@/components/ViewCounter";
import { Button } from "@/components/ui/button";
import { ALADIN_LAYERS, ALADIN_MODEL_INFO, ICON_EU_LAYERS, ICON_EU_MODEL_INFO } from "@/lib/aladin";

const AladinMap = lazyRetry(() => import("@/components/AladinMap"));

type ModelId = "aladin" | "icon-eu";

/** Modely na stránke – mapa sa načíta len pre zvolený model. */
const MODELS: Record<
  ModelId,
  {
    tab: string;
    title: string;
    subtitle: string;
    manifest: string;
    /** manifest s vrstvou vetra (výškové polia) */
    extra?: string;
    layers: typeof ALADIN_LAYERS;
    info: typeof ALADIN_MODEL_INFO;
    note: string;
  }
> = {
  aladin: {
    tab: "ALADIN 2,3 km",
    title: "Model ALADIN 2,3 km",
    subtitle: "Hodinová predpoveď nad Slovenskom na 3 dni · zrážky, búrky, vietor, teplota a sneh",
    manifest: "latest.json",
    extra: "aladin-upper/latest.json",
    layers: ALADIN_LAYERS,
    info: ALADIN_MODEL_INFO,
    note: "Dáta: numerický model ALADIN Českého hydrometeorologického ústavu (opendata.chmi.cz, CC BY 4.0), rozlíšenie 2,3 km. Mapy sa obnovujú 4× denne po každom behu modelu (00, 06, 12 a 18 UTC). Simulovaný radar ukazuje najvyššiu intenzitu zrážok počas hodiny. Smer vetra (vietor 10 m nad zemou) je po 3 hodinách; šípky ukazujú, kam vietor fúka, dlhšia šípka znamená silnejší vietor. Nový sneh je prepočet 1 mm vody ≈ 1 cm snehu, snehová pokrývka je odhad z vodnej hodnoty snehu. Ide o výstup modelu, nie o pozorovanie.",
  },
  "icon-eu": {
    tab: "ICON-EU 6,5 km",
    title: "Model ICON-EU 6,5 km",
    subtitle: "Predpoveď nad Slovenskom na 5 dní · zrážky, búrky, vietor, teplota a sneh",
    manifest: "icon-eu/latest.json",
    layers: ICON_EU_LAYERS,
    info: ICON_EU_MODEL_INFO,
    note: "Dáta: numerický model ICON-EU Nemeckej meteorologickej služby (Deutscher Wetterdienst, opendata.dwd.de, CC BY 4.0), rozlíšenie približne 6,5 km. Mapy sa obnovujú 4× denne po každom behu modelu (00, 06, 12 a 18 UTC). Do +78 h sú po hodine, potom po 3 h – zrážky za hodinu sú vtedy priemer z 3 hodín. Typ zrážok vychádza z kódu počasia modelu. Nový sneh je prepočet 1 mm vody ≈ 1 cm snehu. Ide o výstup modelu, nie o pozorovanie.",
  },
};

export const Route = createFileRoute("/model-aladin")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { model?: ModelId } =>
    search["model"] === "icon-eu" ? { model: "icon-eu" } : {},
  head: () => ({
    meta: [
      { title: "Modely ALADIN a ICON-EU — zrážky, búrky, vietor a sneh | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Mapy predpovede modelov ALADIN (ČHMÚ, 2,3 km, 3 dni) a ICON-EU (DWD, 6,5 km, 5 dní) nad Slovenskom: teplota, oblačnosť, zrážky, typ zrážok, nový sneh, smer a nárazy vetra, CAPE a simulovaný radar.",
      },
      { property: "og:title", content: "Modely ALADIN a ICON-EU — SWS" },
      {
        property: "og:description",
        content: "Predpoveď modelov ALADIN a ICON-EU nad Slovenskom na 3 až 5 dní.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/model-aladin" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/model-aladin" }],
  }),
  component: ModelPage,
});

function Fallback() {
  return (
    <div className="flex aspect-[5/3] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:aspect-auto sm:h-[70dvh]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function ModelPage() {
  usePageView("page", "model-aladin");
  const { model = "aladin" } = Route.useSearch();
  const navigate = useNavigate({ from: "/model-aladin" });
  const m = MODELS[model];
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CloudLightning className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{m.title}</h1>
          <p className="text-sm text-muted-foreground">{m.subtitle}</p>
        </div>
      </header>
      <div
        className="mb-4 inline-flex rounded-lg border border-border bg-card/60 p-1"
        role="tablist"
        aria-label="Model"
      >
        {(Object.keys(MODELS) as ModelId[]).map((id) => (
          <Button
            key={id}
            size="sm"
            role="tab"
            aria-selected={id === model}
            variant={id === model ? "default" : "ghost"}
            onClick={() =>
              navigate({ search: id === "aladin" ? {} : { model: id }, replace: true })
            }
          >
            {MODELS[id].tab}
          </Button>
        ))}
      </div>
      <ClientOnly fallback={<Fallback />}>
        <Suspense fallback={<Fallback />}>
          <AladinMap
            key={model}
            manifestPath={m.manifest}
            extraManifestPath={m.extra}
            layers={m.layers}
            model={m.info}
            windArrows
          />
        </Suspense>
      </ClientOnly>
      <p className="mt-4 text-xs text-muted-foreground">{m.note}</p>
    </div>
  );
}
