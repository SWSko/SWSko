import { logError } from "@/lib/log-error";
import MapFullscreen from "@/components/MapFullscreen";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, useMap, useMapEvents, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  Download,
  Loader2,
  Pause,
  Play,
  RectangleHorizontal,
  Smartphone,
  Square,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LockToBounds, SkBorder } from "@/components/LockToBounds";
import {
  GPH_RANGE,
  GPH_STEP,
  LEVEL_RANGE,
  TEMP_STEP,
  UPPER_LEVELS,
  UPPER_MODELS,
  UPPER_MODEL_LABEL,
  legacyFrame,
  legacyMeta,
  type UpperFrame,
  type UpperLevel,
  type UpperMeta,
  type UpperModel,
  type UpperTempData,
} from "@/lib/upper-temp";
import {
  LINE_STEP,
  drawUpper,
  fillColor,
  frameIsolines,
  geoLines,
  probe as probeAt,
  tempLineStep,
  type FillKind,
  type LineKind,
  type View,
} from "@/lib/upper-render";
import {
  fmtInit,
  layerTitle,
  renderUpperImage,
  upperFilename,
  type UpperImageFormat,
  type UpperImageInput,
} from "@/lib/upper-export";
import { downloadBlob, withFormatSuffix } from "@/lib/social-image";
import { fmtC } from "@/lib/format-num";
import { aladinBase } from "@/lib/aladin";
import { fetchUpperFrame, fetchUpperMeta } from "@/lib/upper-data";
import { refitOnRotate } from "@/lib/map-rotate";
import { lazyRetry } from "@/lib/lazy-retry";
import { useIsStaff } from "@/hooks/useIsStaff";

// výroba videa je len pre admina, ostatným sa jej kód vôbec nesťahuje
const UpperVideoExport = lazyRetry(() => import("@/components/UpperVideoExport"));

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

// ---------------------------------------------------------------------------
// dáta: meta modelu + snímky (hladina × čas) na požiadanie
// ---------------------------------------------------------------------------

type MetaResult = { meta: UpperMeta; legacy: Partial<Record<UpperLevel, UpperTempData>> };

const legacyCache = new Map<string, Promise<UpperTempData>>();
function fetchLegacy(model: UpperModel, level: UpperLevel) {
  const key = `${model}-${level}`;
  let p = legacyCache.get(key);
  if (!p) {
    p = fetch(`${aladinBase()}/upper/${key}.json?t=${Math.floor(Date.now() / 300_000)}`).then(
      (r) => {
        if (!r.ok) throw new Error("Dáta modelu zatiaľ nie sú pripravené");
        return r.json() as Promise<UpperTempData>;
      },
    );
    p.catch(() => legacyCache.delete(key));
    legacyCache.set(key, p);
  }
  return p;
}

function metaOptions(model: UpperModel) {
  return {
    queryKey: ["upper-meta", model],
    queryFn: async (): Promise<MetaResult> => {
      // mriežky pripravuje GitHub Actions (scripts/upper) do verejného úložiska
      const meta = await fetchUpperMeta(model);
      if (meta) return { meta, legacy: {} };
      // starší formát (1°), kým skript nenahrá nový
      const d = await fetchLegacy(model, 850);
      return { meta: legacyMeta(d), legacy: { 850: d } };
    },
    staleTime: 10 * 60_000,
    retry: 2,
    retryDelay: 5_000,
  };
}

function frameOptions(m: MetaResult | undefined, level: UpperLevel, i: number) {
  return {
    queryKey: ["upper-frame", m?.meta.model, m?.meta.run, level, i],
    enabled: !!m && i >= 0 && i < m.meta.times.length,
    queryFn: async (): Promise<UpperFrame> => {
      const meta = m!.meta;
      if (!meta.base) return legacyFrame(await fetchLegacy(meta.model, level), i);
      return fetchUpperFrame(meta, level, i);
    },
    staleTime: Infinity,
    gcTime: 15 * 60_000,
    retry: 2,
  };
}

function useGeo(url: string, outline = false) {
  const [g, setG] = useState<number[][][] | null>(null);
  useEffect(() => {
    let off = false;
    fetch(url)
      .then((r) => r.json())
      .then(async (geo) => {
        if (outline) {
          const { outlineOf } = await import("@/lib/geo-outline");
          geo = outlineOf(geo);
        }
        if (!off) setG(geoLines(geo));
      })
      .catch(logError("UpperTempMap"));
    return () => {
      off = true;
    };
  }, [url, outline]);
  return g;
}

// ---------------------------------------------------------------------------
// živá vrstva: canvas cez celý výrez mapy, prekreslí sa po posune/zoome
// ---------------------------------------------------------------------------

type DrawFn = (ctx: CanvasRenderingContext2D, W: number, H: number, view: View) => void;

function CanvasLayer({ draw }: { draw: DrawFn }) {
  const map = useMap();
  const drawRef = useRef(draw);
  const redrawRef = useRef<() => void>(() => {});
  drawRef.current = draw;
  useEffect(() => {
    const pane = map.getPane("upper") ?? map.createPane("upper");
    pane.style.zIndex = "420";
    pane.style.pointerEvents = "none";
    const c = L.DomUtil.create("canvas", "leaflet-zoom-hide", pane);
    const redraw = () => {
      const size = map.getSize();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(size.x * dpr);
      c.height = Math.round(size.y * dpr);
      c.style.width = `${size.x}px`;
      c.style.height = `${size.y}px`;
      L.DomUtil.setPosition(c, map.containerPointToLayerPoint([0, 0]));
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size.x, size.y);
      const b = map.getBounds();
      drawRef.current(ctx, size.x, size.y, {
        w: b.getWest(),
        e: b.getEast(),
        n: b.getNorth(),
        s: b.getSouth(),
      });
    };
    redrawRef.current = redraw;
    map.on("moveend zoomend resize viewreset", redraw);
    redraw();
    return () => {
      map.off("moveend zoomend resize viewreset", redraw);
      c.remove();
    };
  }, [map]);
  useEffect(() => {
    redrawRef.current();
  }, [draw]);
  return null;
}

function FitEurope() {
  const map = useMap();
  useEffect(() => {
    const fit = () =>
      map.fitBounds(L.latLngBounds([36, -13], [69, 38]), { padding: [4, 4], animate: false });
    fit();
    return refitOnRotate(map, fit);
  }, [map]);
  return null;
}

function MapGrab({ onMap }: { onMap: (m: L.Map) => void }) {
  const map = useMap();
  useEffect(() => {
    onMap(map);
  }, [map, onMap]);
  return null;
}

function ClickProbe({ onClick }: { onClick: (ll: L.LatLng) => void }) {
  useMapEvents({ click: (e) => onClick(e.latlng) });
  return null;
}

function Legend({ level, fill }: { level: UpperLevel; fill: "temp" | "gph" }) {
  const [lo, hi] = fill === "temp" ? LEVEL_RANGE[level] : GPH_RANGE[level];
  const { color, step } = fillColor(level, fill);
  const tick = fill === "temp" ? 6 : level === 500 ? 12 : 8;
  const bands = Array.from(
    { length: Math.round((hi - lo) / step) },
    (_, i) => lo + i * step + step / 2,
  );
  const ticks = Array.from({ length: Math.floor((hi - lo) / tick) + 1 }, (_, i) => lo + i * tick);
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded">
        {bands.map((t) => (
          <span key={t} className="flex-1" style={{ background: `rgb(${color(t).join(",")})` }} />
        ))}
      </div>
      <div className="relative mt-1 h-4 text-[10px] text-muted-foreground">
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute -translate-x-1/2"
            style={{ left: `${((t - lo) / (hi - lo)) * 100}%` }}
          >
            {t}
          </span>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">
        {fill === "temp"
          ? `Plocha: teplota v hladine ${level} hPa (°C) v pásoch po ${TEMP_STEP} °C.`
          : `Plocha: geopotenciál hladiny ${level} hPa (dam) v pásoch po ${GPH_STEP} dam – nízke hodnoty (fialová, modrá) = studený vzduch a tlaková níž, vysoké (žltá, červená) = teplý vzduch a výšková výš.`}
      </p>
    </div>
  );
}

const FORMATS = [
  { id: "original", label: "Výrez mapy", Icon: RectangleHorizontal },
  { id: "fb", label: "Facebook 1200 × 1200", Icon: Square },
  { id: "story", label: "Story 1080 × 1920", Icon: Smartphone },
] as const;

function ImagePreview({ input, onClose }: { input: UpperImageInput; onClose: () => void }) {
  const [format, setFormat] = useState<UpperImageFormat>("fb");
  const [image, setImage] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setImage(null);
    setBusy(true);
    renderUpperImage(input, format)
      .then((r) => {
        if (!cancelled) setImage(r);
      })
      .catch((e: unknown) => {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Export zlyhal.");
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [input, format]);
  const filename = upperFilename(input);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Náhľad obrázka</DialogTitle>
          <DialogDescription>
            {layerTitle(input.level, input.fill, input.lines)} ·{" "}
            {UPPER_MODEL_LABEL[input.meta.model]} · {fmtTime(input.meta.times[input.index]!)}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Formát obrázka">
          {FORMATS.map(({ id, label, Icon }) => (
            <Button
              key={id}
              size="sm"
              variant={format === id ? "default" : "outline"}
              aria-pressed={format === id}
              disabled={format === id}
              onClick={() => setFormat(id)}
            >
              <Icon className="mr-2 h-4 w-4 shrink-0" />
              {label}
            </Button>
          ))}
        </div>
        <div className="flex min-h-40 items-center justify-center" aria-busy={busy}>
          {image ? (
            <img
              src={image.dataUrl}
              alt="Náhľad výškovej mapy"
              className="max-h-[56dvh] max-w-full object-contain"
            />
          ) : (
            <Loader2
              className="h-8 w-8 animate-spin text-primary"
              aria-label="Pripravujem náhľad"
            />
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Zavrieť
          </Button>
          <Button
            disabled={!image || busy}
            onClick={() =>
              image &&
              downloadBlob(
                image.blob,
                format === "original" ? filename : withFormatSuffix(filename, format),
              )
            }
          >
            <Download className="mr-2 h-4 w-4" />
            Stiahnuť PNG
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------

const LINE_LABEL: Record<LineKind, string> = {
  msl: "Izobary",
  gph: "Izohypsy",
  temp: "Izotermy",
};

export default function UpperTempMap() {
  const [level, setLevel] = useState<UpperLevel>(500);
  const [model, setModel] = useState<UpperModel>("gfs");
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [probe, setProbe] = useState<L.LatLng | null>(null);
  const [fill, setFill] = useState<FillKind>("gph");
  const [lineOn, setLineOn] = useState<Record<LineKind, boolean>>({
    msl: true,
    gph: false,
    temp: true,
  });
  const [preview, setPreview] = useState<UpperImageInput | null>(null);
  const borders = useGeo("/data/europe-borders.geojson?v=2");
  const sk = useGeo("/data/sk-districts.geojson", true);
  const mapRef = useRef<L.Map | null>(null);
  const grab = useCallback((m: L.Map) => {
    mapRef.current = m;
  }, []);
  const qc = useQueryClient();
  const { isAdmin } = useIsStaff();

  const mq = useQuery(metaOptions(model));
  const m = mq.data;
  const meta = m?.meta;
  const count = meta?.times.length ?? 0;
  const f = Math.min(frame, Math.max(0, count - 1));

  // po načítaní behu začni pri aktuálnom čase
  const startedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!meta || startedFor.current === `${meta.model}-${meta.run}`) return;
    startedFor.current = `${meta.model}-${meta.run}`;
    const now = Date.now() - 90 * 60_000;
    const i = meta.times.findIndex((t) => Date.parse(t) >= now);
    setFrame(i < 0 ? 0 : i);
  }, [meta]);

  const fq = useQuery(frameOptions(m, level, f));
  // posledná načítaná snímka ostáva na mape, kým sa nenačíta ďalšia
  const shown = useRef<{ fr: UpperFrame; key: string } | null>(null);
  if (fq.data && meta) shown.current = { fr: fq.data, key: `${meta.run}-${level}-${f}` };
  const fr =
    fq.data ??
    (shown.current?.key.startsWith(`${meta?.run}-${level}-`) ? shown.current.fr : undefined);

  // predčítanie susedných snímok (pri prehrávaní všetkých)
  useEffect(() => {
    if (!m) return;
    const idx = playing
      ? Array.from({ length: count }, (_, i) => (f + i) % count)
      : [f + 1, f - 1, f + 2];
    for (const i of idx) if (i >= 0 && i < count) void qc.prefetchQuery(frameOptions(m, level, i));
  }, [m, level, f, playing, count, qc]);

  useEffect(() => {
    if (!playing || count < 2 || !m) return;
    const id = window.setInterval(() => {
      setFrame((i) => {
        const next = (i + 1) % count;
        // ďalej až keď je snímka načítaná
        return qc.getQueryData(frameOptions(m, level, next).queryKey) ? next : i;
      });
    }, 800);
    return () => window.clearInterval(id);
  }, [playing, count, m, level, qc]);

  const lines = useMemo(
    () => (meta && fr ? frameIsolines(meta.grid, fr, lineOn, fill) : null),
    [meta, fr, lineOn, fill],
  );

  const draw = useCallback<DrawFn>(
    (ctx, W, H, view) => {
      if (!meta || !fr || !lines) return;
      drawUpper(ctx, { W, H, view, grid: meta.grid, frame: fr, level, fill, lines, borders });
    },
    [meta, fr, lines, level, fill, borders],
  );

  const g = meta?.grid;
  const bounds = useMemo<[[number, number], [number, number]] | null>(
    () =>
      g
        ? [
            [g.lat0, g.lon0],
            [g.lat0 + (g.ny - 1) * g.d, g.lon0 + (g.nx - 1) * g.d],
          ]
        : null,
    [g?.lat0, g?.lon0, g?.nx, g?.ny, g?.d], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // popup: hodnoty aktuálneho modelu + teplota ostatných modelov v rovnakom čase platnosti
  const others = UPPER_MODELS.filter((x) => x !== model);
  const otherMetas = useQueries({
    queries: others.map((x) => ({ ...metaOptions(x), enabled: probe !== null })),
  });
  const validNow = meta?.times[f];
  const otherFrames = useQueries({
    queries: others.map((_, i) => {
      const om = otherMetas[i]?.data;
      const idx = om && validNow ? om.meta.times.indexOf(validNow) : -1;
      return { ...frameOptions(om, level, idx), enabled: probe !== null && !!om && idx >= 0 };
    }),
  });
  const here = probe && meta && fr ? probeAt(meta.grid, fr, probe.lat, probe.lng) : null;

  const currentView = (): View | null => {
    const b = mapRef.current?.getBounds();
    return b
      ? {
          s: Math.max(-85, b.getSouth()),
          n: Math.min(85, b.getNorth()),
          w: b.getWest(),
          e: b.getEast(),
        }
      : null;
  };
  const exportBtn = (
    <Button
      size="sm"
      variant="outline"
      disabled={!meta || !fr || !lines}
      onClick={() => {
        if (!meta || !fr || !lines) return;
        const view = currentView() ?? { s: 36, n: 69, w: -13, e: 38 };
        setPreview({ meta, frame: fr, index: f, level, fill, lines, view, borders, sk });
      }}
    >
      <Download className="mr-1 h-4 w-4" /> Stiahnuť obrázok
    </Button>
  );

  const fillLabel = { gph: "Geopotenciál", temp: "Teplota", none: "Bez plochy" }[fill];
  const layerSummary = [
    fillLabel,
    ...(["msl", "gph", "temp"] as LineKind[])
      .filter((k) => lineOn[k])
      .map((k) => LINE_LABEL[k].toLowerCase()),
  ].join(" · ");
  const videoBtn = isAdmin && m && count > 1 && (
    <Suspense fallback={null}>
      <UpperVideoExport
        input={{ meta: m.meta, level, fill, lineOn, borders, sk }}
        layers={layerSummary}
        current={f}
        getView={currentView}
        loadFrame={(i) => qc.fetchQuery(frameOptions(m, level, i))}
        onOpen={() => setPlaying(false)}
      />
    </Suspense>
  );
  const layerControls = (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className="flex flex-wrap items-center rounded-lg border border-border p-0.5"
        aria-label="Farebná plocha"
      >
        <span className="px-2 text-xs text-muted-foreground">Plocha</span>
        {(
          [
            ["gph", "Geopotenciál"],
            ["temp", "Teplota"],
            ["none", "Bez plochy"],
          ] as const
        ).map(([k, label]) => (
          <Button
            key={k}
            size="sm"
            variant={fill === k ? "default" : "ghost"}
            aria-pressed={fill === k}
            onClick={() => setFill(k)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div
        className="flex flex-wrap items-center rounded-lg border border-border p-0.5"
        aria-label="Čiary"
      >
        <span className="px-2 text-xs text-muted-foreground">Čiary</span>
        {(["msl", "gph", "temp"] as LineKind[]).map((k) => (
          <Button
            key={k}
            size="sm"
            variant={lineOn[k] ? "default" : "ghost"}
            aria-pressed={lineOn[k]}
            title={
              k === "msl"
                ? `Tlak na hladine mora po ${LINE_STEP.msl} hPa`
                : k === "gph"
                  ? `Geopotenciál po ${LINE_STEP.gph} dam`
                  : "Teplota hladiny"
            }
            onClick={() => setLineOn((o) => ({ ...o, [k]: !o[k] }))}
          >
            {LINE_LABEL[k]}
          </Button>
        ))}
      </div>
    </div>
  );

  const step = meta?.steps[f];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-border p-0.5">
          {UPPER_LEVELS.map((l) => (
            <Button
              key={l}
              size="sm"
              variant={l === level ? "default" : "ghost"}
              className="px-2 sm:px-3"
              onClick={() => setLevel(l)}
            >
              {l}
              <span className="hidden sm:inline">&nbsp;hPa</span>
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap rounded-lg border border-border p-0.5">
          {UPPER_MODELS.map((x) => (
            <Button
              key={x}
              size="sm"
              variant={x === model ? "default" : "ghost"}
              className="px-2 sm:px-3"
              onClick={() => setModel(x)}
            >
              {UPPER_MODEL_LABEL[x]}
            </Button>
          ))}
        </div>
        <div className="hidden sm:contents">{layerControls}</div>
        <div className="ml-auto hidden flex-wrap gap-2 sm:flex">
          {videoBtn}
          {exportBtn}
        </div>
      </div>

      <details className="group rounded-lg border border-border sm:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm [&::-webkit-details-marker]:hidden">
          <span>
            <span className="text-muted-foreground">Vrstvy: </span>
            <span className="font-medium">{layerSummary}</span>
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-border p-2">{layerControls}</div>
      </details>

      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border sm:aspect-[16/10]">
        <MapContainer
          center={[52, 12]}
          zoom={4}
          minZoom={2}
          maxZoom={8}
          zoomSnap={0.25}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          scrollWheelZoom
        >
          <FitEurope />
          <MapGrab onMap={grab} />
          <ClickProbe onClick={setProbe} />
          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution="Esri World Imagery | GFS © NOAA | ECMWF IFS open data (CC BY 4.0) | ICON © DWD"
            maxNativeZoom={19}
            maxZoom={8}
          />
          <CanvasLayer draw={draw} />
          {probe && meta && (
            <Popup position={probe} eventHandlers={{ remove: () => setProbe(null) }}>
              <div className="space-y-0.5 text-xs">
                <b>
                  {UPPER_MODEL_LABEL[model]} · {level} hPa · {fmtTime(meta.times[f]!)}
                </b>
                <div>Teplota: {here?.t == null ? "—" : fmtC(here.t)}</div>
                <div>Geopotenciál: {here?.gh == null ? "—" : `${Math.round(here.gh)} dam`}</div>
                <div>
                  Tlak na hl. mora: {here?.msl == null ? "—" : `${here.msl.toFixed(1)} hPa`}
                </div>
                {others.map((x, i) => {
                  const om = otherMetas[i]?.data;
                  const ofr = otherFrames[i]?.data;
                  const v = om && ofr ? probeAt(om.meta.grid, ofr, probe.lat, probe.lng).t : null;
                  return (
                    <div key={x} className="text-muted-foreground">
                      {UPPER_MODEL_LABEL[x]} teplota: {v == null ? "—" : fmtC(v)}
                    </div>
                  );
                })}
              </div>
            </Popup>
          )}
          <SkBorder zIndex={460} />
          {bounds && <LockToBounds bounds={bounds} loose />}
          <MapFullscreen />
        </MapContainer>
        {(!meta || !fr) && (
          <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center gap-2 bg-background/60 text-sm">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <span>
              {mq.error ? `${(mq.error as Error).message} — skúšam znova…` : "Načítavam model…"}
            </span>
          </div>
        )}
      </div>

      {meta && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-card/40 p-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pauza" : "Prehrať"}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
          <input
            type="range"
            min={0}
            max={count - 1}
            value={f}
            onChange={(e) => {
              setPlaying(false);
              setFrame(Number(e.target.value));
            }}
            className="min-w-40 flex-1 accent-primary"
            aria-label="Čas predpovede"
          />
          <span className="text-right text-xs tabular-nums">
            <span className="font-medium">{fmtTime(meta.times[f]!)}</span>
            {step != null && Number.isFinite(step) && (
              <span className="text-muted-foreground"> · +{step} h</span>
            )}
            {meta.init && (
              <span className="block text-[11px] text-muted-foreground">
                beh {UPPER_MODEL_LABEL[meta.model]} {fmtInit(meta.init)}
              </span>
            )}
          </span>
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2 sm:hidden">
        {videoBtn}
        {exportBtn}
      </div>

      {meta && Date.now() - Date.parse(meta.generatedAt) > 18 * 60 * 60_000 && (
        <p className="text-xs text-muted-foreground">
          Zobrazený je starší beh (spracovaný {fmtTime(meta.generatedAt)}). Novší sa načíta podľa
          dostupnosti zdroja.
        </p>
      )}
      {fill !== "none" ? <Legend level={level} fill={fill} /> : null}
      {lineOn.msl || lineOn.gph || lineOn.temp ? (
        <p className="-mt-2 text-[11px] text-muted-foreground">
          {lineOn.msl
            ? `Biele čiary: tlak prepočítaný na hladinu mora po ${LINE_STEP.msl} hPa. `
            : ""}
          {lineOn.gph
            ? `${fill !== "none" ? "Čierne" : "Svetlé"} čiary: geopotenciál ${level} hPa po ${LINE_STEP.gph} dam. `
            : ""}
          {lineOn.temp
            ? `Sivé prerušované: izotermy ${level} hPa po ${tempLineStep(fill)} °C (0 °C hrubšie).`
            : ""}
        </p>
      ) : null}
      {preview && <ImagePreview input={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}
