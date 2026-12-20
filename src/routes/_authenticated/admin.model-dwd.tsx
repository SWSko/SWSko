import { createFileRoute, ClientOnly, Link } from "@tanstack/react-router";
import { Suspense } from "react";
import { CloudRain, Loader2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { ALADIN_UPPER_LAYERS, adminLayers, DWD_ADMIN_MODELS } from "@/lib/aladin";
import { Button } from "@/components/ui/button";

const AladinMap = lazyRetry(() => import("@/components/AladinMap"));

/** Ďalšie modely DWD (ICON-D2, RUC, ansámbel EPS, globálny ICON, AICON, ICON-ART) – len pre adminov. */
export const Route = createFileRoute("/_authenticated/admin/model-dwd")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { m?: string } =>
    DWD_ADMIN_MODELS.some((x) => x.id === search["m"]) ? { m: search["m"] as string } : {},
  component: AdminDwdPage,
  head: () => ({
    meta: [{ title: "Modely DWD (ICON-D2, EPS, ICON, AICON, ICON-ART) | Administrácia SWS" }],
  }),
});

function Fallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40 sm:aspect-auto sm:h-[70dvh]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function AdminDwdPage() {
  const { m } = Route.useSearch();
  const model = DWD_ADMIN_MODELS.find((x) => x.id === m) ?? DWD_ADMIN_MODELS[0]!;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CloudRain className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{model.title}</h1>
          <p className="text-sm text-muted-foreground">{model.desc}</p>
        </div>
      </header>
      <div className="mb-4 flex flex-wrap gap-1.5" aria-label="Model">
        {DWD_ADMIN_MODELS.map((x) => (
          <Button key={x.id} size="sm" variant={x.id === model.id ? "default" : "outline"} asChild>
            <Link to="/admin/model-dwd" search={{ m: x.id }}>
              {x.title}
            </Link>
          </Button>
        ))}
      </div>
      <ClientOnly fallback={<Fallback />}>
        <Suspense fallback={<Fallback />}>
          <AladinMap
            key={model.id}
            manifestPath={model.manifest}
            extraManifestPath={model.extra}
            layers={model.extra ? adminLayers(model.layers, ALADIN_UPPER_LAYERS) : model.layers}
            model={model.info}
            download
            countryBorders
            satelliteZoom
          />
        </Suspense>
      </ClientOnly>
      <p className="mt-4 text-xs text-muted-foreground">
        Dáta: Deutscher Wetterdienst, open data (CC BY 4.0). Modely sa spracúvajú z natívnej
        ikosaedrickej siete do pravidelnej mriežky. Pri ansámbli EPS je čas na mape koniec 24 h
        okna, za ktoré sa pravdepodobnosť počíta. Ak model ešte nemá spracovaný žiadny beh, mapa sa
        nenačíta.
      </p>
    </div>
  );
}
