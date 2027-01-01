import { createFileRoute, ClientOnly, Link } from "@tanstack/react-router";
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  DownloadIcon,
  ImagePlusIcon,
  LayoutGridIcon,
  Loader2Icon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import ExportOptions from "@/components/ExportOptions";
import RadarImageExport from "@/components/RadarImageExport";
import TemperatureImageExport from "@/components/TemperatureImageExport";
import { Button } from "@/components/ui/button";
import {
  COLLAGE_MAX,
  collageFilename,
  collageLayouts,
  renderCollage,
  type CollageLayout,
} from "@/lib/collage-image";
import type { HeatKind } from "@/lib/heat";
import { ImageSourceContext, type ImageRender } from "@/lib/image-source";
import { lazyRetry } from "@/lib/lazy-retry";
import { useMapArea, type MapArea } from "@/lib/map-area";
import { downloadBlob } from "@/lib/social-image";

const TempTrendMap = lazyRetry(() => import("@/components/TempTrendMap"));
const PressureMap = lazyRetry(() => import("@/components/PressureMap"));
const WindMap = lazyRetry(() => import("@/components/WindMap"));
const WindDirectionMap = lazyRetry(() => import("@/components/WindDirectionMap"));
const PrecipMap = lazyRetry(() => import("@/components/PrecipMap"));
const StationPrecipMap = lazyRetry(() => import("@/components/StationPrecipMap"));
const LightningMap = lazyRetry(() => import("@/components/LightningMap"));
const SatelliteMap = lazyRetry(() => import("@/components/SatelliteMap"));

export const Route = createFileRoute("/_authenticated/admin/kolaz")({
  component: CollagePage,
  head: () => ({
    meta: [
      { title: "Koláž z máp | Administrácia" },
      { name: "description", content: "Spojenie viacerých máp do jedného obrázka." },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type Source = {
  id: string;
  label: string;
  /** voľba Body / Plocha */
  heat?: HeatKind;
  /** komponent, ktorého tlačidlo „Stiahnuť obrázok“ dodá grafiku */
  node: (area: MapArea) => ReactNode;
};

const SOURCES: Source[] = [
  { id: "teplota", label: "Teplota", heat: "temp", node: () => <TemperatureImageExport /> },
  {
    id: "zmena-teploty",
    label: "Zmena teploty",
    heat: "tempTrend",
    node: () => <TempTrendMap />,
  },
  { id: "tlak", label: "Tlak", heat: "pressure", node: () => <PressureMap view="now" /> },
  {
    id: "zmena-tlaku",
    label: "Zmena tlaku",
    heat: "pressureTrend",
    node: () => <PressureMap view="trend" />,
  },
  { id: "vietor", label: "Nárazy vetra", heat: "wind", node: () => <WindMap /> },
  { id: "smer-vetra", label: "Smer vetra", node: () => <WindDirectionMap /> },
  { id: "radar", label: "Radar", node: (area) => <RadarImageExport area={area} /> },
  { id: "zrazky", label: "Zrážky v okresoch", node: () => <PrecipMap /> },
  {
    id: "uhrn",
    label: "Úhrn zrážok za 24 h",
    heat: "precip",
    node: () => <StationPrecipMap />,
  },
  { id: "blesky", label: "Blesky", heat: "lightning", node: () => <LightningMap /> },
  { id: "druzica", label: "Družica", node: () => <SatelliteMap /> },
];

const LAYOUT_LABEL: Record<CollageLayout, string> = {
  row: "Vedľa seba",
  column: "Pod sebou",
  grid: "Mriežka",
  story: "IG Story",
};

type Picked = { id: string; label: string; source?: Source; file?: string };
type Result = { url: string; blob: Blob };

const chip = (on: boolean) =>
  `min-h-10 rounded-full border px-4 text-sm font-semibold disabled:opacity-40 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card/60 hover:border-primary/50"}`;

/** Skrytá mapa, ktorá dodá svoj obrázok. */
function HiddenSource({
  source,
  area,
  onRender,
}: {
  source: Source;
  area: MapArea;
  onRender: (id: string, render: ImageRender | null) => void;
}) {
  const register = useCallback(
    (render: ImageRender | null) => onRender(source.id, render),
    [source.id, onRender],
  );
  return (
    <ImageSourceContext.Provider value={register}>
      <Suspense fallback={null}>{source.node(area)}</Suspense>
    </ImageSourceContext.Provider>
  );
}

function CollagePage() {
  const qc = useQueryClient();
  const [area, setArea] = useMapArea();
  const [picked, setPicked] = useState<Picked[]>([]);
  const [layout, setLayout] = useState<CollageLayout>("row");
  const [ready, setReady] = useState<Record<string, boolean>>({});
  const renders = useRef(new Map<string, ImageRender>());
  /** hotové obrázky poslednej koláže – zmena rozloženia ich už nekreslí znova */
  const tiles = useRef<string[] | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");

  useEffect(() => {
    if (!result) return;
    return () => URL.revokeObjectURL(result.url);
  }, [result]);

  const onRender = useCallback((id: string, render: ImageRender | null) => {
    if (render) renders.current.set(id, render);
    else renders.current.delete(id);
    setReady((r) => ({ ...r, [id]: !!render }));
  }, []);

  const reset = () => {
    tiles.current = null;
    setResult(null);
  };
  const change = (next: Picked[]) => {
    setPicked(next);
    setLayout(collageLayouts(next.length)[0]!);
    reset();
  };
  const toggle = (item: Picked) =>
    change(
      picked.some((p) => p.id === item.id)
        ? picked.filter((p) => p.id !== item.id)
        : [...picked, item],
    );

  const addFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () =>
      toggle({
        id: `subor-${Date.now()}`,
        label: file.name,
        file: String(reader.result),
      });
    reader.onerror = () => toast.error("Obrázok sa nepodarilo načítať.");
    reader.readAsDataURL(file);
  };

  const waiting = picked.filter((p) => p.source && !ready[p.id]);
  const full = picked.length >= COLLAGE_MAX;

  const run = async (work: () => Promise<Blob>) => {
    setBusy(true);
    try {
      const blob = await work();
      setResult({ blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Koláž sa nepodarilo vytvoriť.");
    } finally {
      setProgress("");
      setBusy(false);
    }
  };

  const create = () =>
    run(async () => {
      // doplnkové údaje (susedné stanice, zmeny za hodinu) ešte môžu dobiehať
      for (let i = 0; i < 40 && qc.isFetching(); i++) await new Promise((r) => setTimeout(r, 200));
      const list: string[] = [];
      for (const [i, p] of picked.entries()) {
        setProgress(`Kreslím ${i + 1}/${picked.length}: ${p.label}…`);
        const render = renders.current.get(p.id);
        if (!p.file && !render) throw new Error(`${p.label}: údaje nie sú načítané.`);
        list.push(p.file ?? (await render!()).dataUrl);
      }
      tiles.current = list;
      return renderCollage(list, layout);
    });

  const changeLayout = (next: CollageLayout) => {
    setLayout(next);
    const list = tiles.current;
    if (list) void run(() => renderCollage(list, next));
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <Link
        to="/admin"
        search={{ tab: "nastroje" }}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Administrácia
      </Link>
      <h1 className="mt-3 text-2xl font-bold tracking-tight">Koláž z máp</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Vyber 2 až {COLLAGE_MAX} mapy v poradí, v akom majú byť v obrázku.
      </p>

      <h2 className="mt-6 text-sm font-semibold">Mapy</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {SOURCES.map((s) => {
          const order = picked.findIndex((p) => p.id === s.id);
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={order >= 0}
              disabled={busy || (order < 0 && full)}
              className={chip(order >= 0)}
              onClick={() => toggle({ id: s.id, label: s.label, source: s })}
            >
              {order >= 0 ? `${order + 1}. ` : ""}
              {s.label}
            </button>
          );
        })}
        {picked.map((p, i) =>
          p.file ? (
            <button
              key={p.id}
              type="button"
              disabled={busy}
              aria-label={`Odobrať ${p.label}`}
              className={`${chip(true)} inline-flex max-w-60 items-center gap-1`}
              onClick={() => toggle(p)}
            >
              <span className="truncate">
                {i + 1}. {p.label}
              </span>
              <XIcon className="h-4 w-4 shrink-0" />
            </button>
          ) : null,
        )}
        <label
          className={`${chip(false)} inline-flex items-center gap-2 ${busy || full ? "pointer-events-none opacity-40" : "cursor-pointer"}`}
        >
          <ImagePlusIcon className="h-4 w-4" />
          Vlastný obrázok
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy || full}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) addFile(file);
            }}
          />
        </label>
      </div>

      {picked.some((p) => p.source?.heat) ? (
        <div className="mt-5 space-y-3">
          <h2 className="text-sm font-semibold">Zobrazenie</h2>
          {picked.map((p) =>
            p.source?.heat ? (
              <div key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="w-40 text-sm text-muted-foreground">{p.label}</span>
                <ExportOptions
                  kind={p.source.heat}
                  simple={p.source.heat === "lightning"}
                  onChange={reset}
                />
              </div>
            ) : null,
          )}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-x-8 gap-y-5">
        <div>
          <h2 className="text-sm font-semibold">Výrez</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["sk", "region"] as const).map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={area === a}
                disabled={busy}
                className={chip(area === a)}
                onClick={() => {
                  setArea(a);
                  reset();
                }}
              >
                {a === "sk" ? "Slovensko" : "Slovensko a okolie"}
              </button>
            ))}
          </div>
        </div>
        {picked.length >= 2 ? (
          <div>
            <h2 className="text-sm font-semibold">Rozloženie</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {collageLayouts(picked.length).map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={layout === l}
                  disabled={busy}
                  className={chip(layout === l)}
                  onClick={() => changeLayout(l)}
                >
                  {LAYOUT_LABEL[l]}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button
          disabled={busy || picked.length < 2 || waiting.length > 0}
          onClick={() => void create()}
        >
          {busy ? (
            <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <LayoutGridIcon className="mr-2 h-4 w-4" />
          )}
          Vytvoriť koláž
        </Button>
        <Button
          variant="secondary"
          disabled={busy || !result}
          onClick={() => result && downloadBlob(result.blob, collageFilename())}
        >
          <DownloadIcon className="mr-2 h-4 w-4" />
          Stiahnuť koláž
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {progress ||
            (waiting.length ? `Načítavam: ${waiting.map((p) => p.label).join(", ")}…` : "")}
        </p>
      </div>

      {result ? (
        <img
          src={result.url}
          alt="Náhľad koláže"
          className="mx-auto mt-5 max-h-[80dvh] rounded-lg border border-border"
        />
      ) : null}

      {/* mapy sú mimo obrazovky, potrebujeme len ich obrázky */}
      <div inert aria-hidden="true" className="fixed top-0 -left-[2000px] h-[700px] w-[900px]">
        <ClientOnly>
          {picked.map((p) =>
            p.source ? (
              <HiddenSource key={p.id} source={p.source} area={area} onRender={onRender} />
            ) : null,
          )}
        </ClientOnly>
      </div>
    </div>
  );
}
