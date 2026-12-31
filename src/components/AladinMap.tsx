import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ImageOverlay, MapContainer, TileLayer } from "react-leaflet";
import type { LatLngBoundsLiteral } from "leaflet";
import { CountryBorders, LockToBounds, SkBorder } from "@/components/LockToBounds";
import { FitArea, MapAreaToggle } from "@/components/MapArea";
import ShearBarbs from "@/components/ShearBarbs";
import { REGION_BOUNDS, useMapArea } from "@/lib/map-area";
import "leaflet/dist/leaflet.css";
import { Download, Loader2, Pause, Play } from "lucide-react";
import { useGustMax } from "@/hooks/useGustMax";
import { GUST_MAX_LAYER, addGustMax, periodStart } from "@/lib/gust-max";
import { Button } from "@/components/ui/button";
import MapFullscreen from "@/components/MapFullscreen";
import {
  ALADIN_LAYERS,
  ALADIN_MODEL_INFO,
  aladinBase,
  aladinFrameUrl,
  aladinVectorUrl,
  mergeManifests,
  nearestHour,
  validTime,
  visibleLayers,
  type AladinLayer,
  type AladinManifest,
  type MapModelInfo,
} from "@/lib/aladin";
import {
  barTicks,
  renderAladinPng,
  legendColor,
  type ModelImageMetadata,
} from "@/lib/aladin-export";
import AladinImagePreview from "@/components/AladinImagePreview";

const fmtValid = (d: Date) =>
  d.toLocaleString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

function Legend({ spec }: { spec: AladinLayer }) {
  if (spec.style === "bar") {
    return (
      <div className="mt-3 max-w-3xl text-[11px] text-muted-foreground">
        <div className="flex h-4 overflow-hidden rounded-sm">
          {spec.legend.map((item, i) => (
            <span key={i} className="flex-1" style={{ background: legendColor(item.c) }} />
          ))}
        </div>
        <div className="relative mt-1 h-4">
          {barTicks(spec).map((t) => (
            <span
              key={t.pos}
              className="absolute -translate-x-1/2 tabular-nums"
              style={{ left: `${t.pos * 100}%` }}
            >
              {t.label}
            </span>
          ))}
        </div>
        <p className="mt-0.5">
          {spec.label}
          {spec.unit ? ` (${spec.unit})` : ""}
          {spec.note ? ` ${spec.note}` : ""}
        </p>
      </div>
    );
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
      <span className="font-medium text-foreground">
        {spec.label}
        {spec.unit ? ` (${spec.unit})` : ""}
      </span>
      {spec.legend.map((item, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          <span
            className="inline-block h-3 w-4 rounded-sm border border-white/15"
            style={{
              background: item.c.length === 9 ? `#${item.c.slice(1, 7)}` : item.c,
              opacity: item.c.length === 9 ? parseInt(item.c.slice(7), 16) / 255 + 0.15 : 1,
            }}
          />
          {item.t ?? (item.v <= -99 ? `< ${spec.legend[i + 1]?.v}` : `≥ ${item.v}`)}
        </span>
      ))}
    </div>
  );
}

/** Pomer výrezu ALADIN/ICON-EU (45,6–51,2 °N, 12–26 °E), kým sa nenačíta manifest. */
const MODEL_RATIO = 5 / 3;

/** Pomer šírka/výška výrezu [[juh, západ], [sever, východ]] v projekcii Mercator. */
function mercatorRatio([[s, w], [n, e]]: [[number, number], [number, number]]): number {
  const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const r = ((e - w) * Math.PI) / 180 / (y(n) - y(s));
  return Number.isFinite(r) && r > 0 ? r : MODEL_RATIO;
}

/** Výrez „Slovensko“ pri ovládaní ako na družici. */
const SK_VIEW: LatLngBoundsLiteral = [
  [47.73, 16.83],
  [49.61, 22.57],
];
const REGION_VIEW: LatLngBoundsLiteral = [
  [REGION_BOUNDS.south, REGION_BOUNDS.west],
  [REGION_BOUNDS.north, REGION_BOUNDS.east],
];

export default function AladinMap({
  manifestPath = "latest.json",
  extraManifestPath,
  layers = ALADIN_LAYERS,
  download = false,
  satelliteZoom = false,
  model = ALADIN_MODEL_INFO,
  countryBorders = false,
  windArrows = false,
}: {
  /** manifest v buckete */
  manifestPath?: string;
  /** ďalší manifest s vrstvami navyše (admin: aladin-upper/latest.json); ak chýba, ignoruje sa */
  extraManifestPath?: string;
  layers?: Array<{ id: string; short: string }>;
  /** tlačidlo na stiahnutie obrázka mapy (admin) */
  download?: boolean;
  /** priblíženie ako na družici: výrez Slovensko / okolie / Európa, bez kolieska, zoom 4–10 */
  satelliteZoom?: boolean;
  /** model (ALADIN, ICON-EU) – popisy a atribúcia */
  model?: MapModelInfo;
  /** admin: jemné hranice všetkých štátov namiesto zvýrazneného Slovenska */
  countryBorders?: boolean;
  /** verejné mapy: obyčajné šípky smeru vetra namiesto meteorologických značiek */
  windArrows?: boolean;
} = {}) {
  const base = useMemo(() => aladinBase(), []);
  const [manifest, setManifest] = useState<AladinManifest | null>(null);
  const [failed, setFailed] = useState(false);
  const [layer, setLayer] = useState(layers[0]!.id);
  const [fh, setFh] = useState(1);
  const [playing, setPlaying] = useState(false);
  /** najvyšší náraz: prvá snímka obdobia; null = od začiatku behu */
  const [maxFrom, setMaxFrom] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [preview, setPreview] = useState<{
    dataUrl: string;
    blob: Blob;
    filename: string;
    caption: string;
    metadata: ModelImageMetadata;
  } | null>(null);
  const [area, setArea] = useMapArea();
  const [europe, setEurope] = useState(false);

  useEffect(() => {
    let cancel = false;
    const load = (path: string) =>
      fetch(`${base}/${path}?t=${Math.floor(Date.now() / 60_000)}`).then((r) =>
        r.ok ? (r.json() as Promise<AladinManifest>) : Promise.reject(new Error(String(r.status))),
      );
    Promise.all([
      load(manifestPath),
      extraManifestPath ? load(extraManifestPath).catch(() => null) : null,
    ])
      .then(([main, extra]) => {
        if (cancel) return;
        const m = addGustMax(
          mergeManifests(main, extra),
          layers.some((l) => l.id === GUST_MAX_LAYER),
        );
        setManifest(m);
        // prvá vrstva, ktorú model má (napr. ALADIN nemá teplotu povrchu)
        const first = visibleLayers(layers, m)[0]?.id ?? layers[0]!.id;
        setLayer((cur) => (visibleLayers(layers, m).some((l) => l.id === cur) ? cur : first));
        // začni pri aktuálnej hodine
        const now = Math.round((Date.now() - new Date(m.run).getTime()) / 3_600_000);
        setFh(nearestHour(m.layers[first]?.hours ?? [], Math.max(1, now)));
      })
      .catch(() => !cancel && setFailed(true));
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, manifestPath, extraManifestPath]);

  const isMax = layer === GUST_MAX_LAYER;
  const allHours = useMemo(() => manifest?.layers[layer]?.hours ?? [], [manifest, layer]);
  const hours = useMemo(
    () => (isMax && maxFrom != null ? allHours.filter((h) => h >= maxFrom) : allHours),
    [allHours, isMax, maxFrom],
  );
  const gustMax = useGustMax(isMax, base, manifest, hours);
  // vrstvy z iného manifestu môžu mať väčší výrez
  const bounds = manifest ? (manifest.layers[layer]?.bounds ?? manifest.bounds) : null;
  const active = hours.length ? nearestHour(hours, fh) : null;
  const idx = active == null ? -1 : hours.indexOf(active);
  // na mobile mapa v pomere výrezu modelu (Mercator), nie 62 % výšky obrazovky
  const view = useMemo<LatLngBoundsLiteral | null>(
    () => (europe ? bounds : area === "region" ? REGION_VIEW : SK_VIEW),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [europe, area, bounds?.flat().join()],
  );
  // admin (výrez SK / okolie / Európa): pomer zvoleného výrezu, aby mapa nebola ani nudlička
  const ratio = useMemo(() => {
    if (satelliteZoom)
      return view
        ? Math.min(1.7, Math.max(0.8, mercatorRatio(view as [[number, number], [number, number]])))
        : MODEL_RATIO;
    return manifest ? mercatorRatio(manifest.bounds) : MODEL_RATIO;
  }, [satelliteZoom, view, manifest]);

  const periodFrom =
    isMax && manifest && hours.length
      ? fmtValid(validTime(manifest, periodStart(allHours, hours[0]!), layer))
      : null;
  const layerSpec = manifest?.layers[layer];
  const spec =
    layerSpec && periodFrom
      ? { ...layerSpec, label: `${layerSpec.label} od ${periodFrom}` }
      : layerSpec;
  const frameUrl = (h: number) =>
    isMax ? gustMax.frames.get(h) : manifest ? aladinFrameUrl(base, manifest, layer, h) : undefined;

  const fhRef = useRef(fh);
  fhRef.current = fh;
  const readyRef = useRef<ReadonlyMap<number, string> | null>(null);
  readyRef.current = isMax ? gustMax.frames : null;
  useEffect(() => {
    if (!playing || hours.length < 2) return;
    const t = window.setInterval(() => {
      const i = hours.indexOf(nearestHour(hours, fhRef.current));
      const next = hours[(i + 1) % hours.length]!;
      // najvyšší náraz: ďalej až keď je mapa dopočítaná
      if (!readyRef.current || readyRef.current.has(next)) setFh(next);
    }, 700);
    return () => window.clearInterval(t);
  }, [playing, hours]);

  const runLabel = manifest
    ? new Date(manifest.layers[layer]?.run ?? manifest.run).toLocaleString("sk-SK", {
        day: "numeric",
        month: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bratislava",
      })
    : "";

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Vrstvy modelu">
        {visibleLayers(layers, manifest).map((l) => (
          <Button
            key={l.id}
            size="sm"
            variant={l.id === layer ? "default" : "outline"}
            aria-pressed={l.id === layer}
            onClick={() => setLayer(l.id)}
          >
            {l.short}
          </Button>
        ))}
      </div>

      {satelliteZoom ? (
        <MapAreaToggle
          area={area}
          onChange={(a) => {
            setEurope(false);
            setArea(a);
          }}
          extra={{ label: "Európa", active: europe, onSelect: () => setEurope(true) }}
        />
      ) : null}

      <div
        className="relative aspect-(--map-ratio) w-full overflow-hidden rounded-xl border border-border bg-map-surface sm:aspect-auto sm:h-[70dvh]"
        style={{ "--map-ratio": ratio } as CSSProperties}
      >
        <MapContainer
          center={[48.7, 19.5]}
          zoom={7}
          minZoom={satelliteZoom ? 4 : 6}
          maxZoom={satelliteZoom ? 10 : 11}
          zoomSnap={0.25}
          maxBoundsViscosity={satelliteZoom ? undefined : 1}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          scrollWheelZoom={!satelliteZoom}
        >
          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
            attribution="Esri, HERE, Garmin, OpenStreetMap"
            maxNativeZoom={16}
          />
          {manifest
            ? hours.map((h) => {
                const url = frameUrl(h);
                return url ? (
                  <ImageOverlay
                    key={`${layer}-${h}`}
                    url={url}
                    bounds={bounds!}
                    opacity={h === active ? 0.85 : 0}
                    zIndex={h === active ? 450 : 400}
                    attribution={model.attribution}
                  />
                ) : null;
              })
            : null}
          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
            maxNativeZoom={16}
            zIndex={650}
          />
          {manifest?.layers[layer]?.vectors && active != null && bounds ? (
            <ShearBarbs
              url={aladinVectorUrl(base, manifest, layer, active)}
              bounds={bounds}
              symbol={windArrows ? "arrow" : "barb"}
            />
          ) : null}
          {countryBorders ? <CountryBorders /> : <SkBorder />}
          {satelliteZoom ? (
            view ? (
              <FitArea area="sk" bounds={view} />
            ) : null
          ) : manifest ? (
            // zámok podľa hlavného výrezu – vrstvy s väčšou plochou nemenia priblíženie
            <LockToBounds
              bounds={manifest.bounds}
              fitOnStart={window.matchMedia("(max-width: 639px)").matches}
            />
          ) : null}
          <MapFullscreen />
        </MapContainer>
        {!manifest ? (
          <div className="absolute inset-0 z-[700] flex items-center justify-center bg-background/40 text-sm text-muted-foreground">
            {failed ? (
              "Mapy modelu sa pripravujú, skús to o chvíľu."
            ) : (
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            )}
          </div>
        ) : null}
        {isMax && active != null && !gustMax.frames.has(active) ? (
          <div
            role="status"
            className="absolute inset-0 z-[700] flex items-center justify-center gap-2 bg-background/40 text-sm"
          >
            {gustMax.failed ? (
              "Niektorú snímku modelu sa nepodarilo načítať, skús to o chvíľu."
            ) : (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                Počítam najvyššie nárazy: {gustMax.frames.size} / {idx + 1}
              </>
            )}
          </div>
        ) : null}
      </div>

      {manifest && active != null ? (
        <div className="mt-3 rounded-xl border border-border bg-card/60 p-2 sm:p-3">
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8 shrink-0"
              aria-label={playing ? "Pauza" : "Prehrať"}
              onClick={() => setPlaying(!playing)}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <input
              type="range"
              min={0}
              max={hours.length - 1}
              value={idx}
              onChange={(e) => {
                setPlaying(false);
                setFh(hours[Number(e.target.value)]);
              }}
              className="w-full accent-[hsl(var(--primary))]"
              aria-label="Čas predpovede"
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              {periodFrom ? `${periodFrom} – ` : ""}
              {fmtValid(validTime(manifest, active, layer))}{" "}
              <span className="text-muted-foreground">· +{active} h</span>
            </span>
            <span className="flex items-center gap-2 text-muted-foreground">
              Beh modelu {runLabel}
              {download && manifest.layers[layer] ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1.5 px-2 text-xs"
                  disabled={exporting || !frameUrl(active)}
                  onClick={() => {
                    const url = frameUrl(active);
                    if (!spec || !bounds || !url) return;
                    const selectedBounds = satelliteZoom && view ? view : bounds;
                    const exportArea = satelliteZoom ? (europe ? "europe" : area) : "europe";
                    const valid = fmtValid(validTime(manifest, active, layer));
                    const caption = `${model.name} · ${periodFrom ? `Obdobie: ${periodFrom} – ${valid}` : `Platnosť predpovede: ${valid}`} (+${active} h) · beh ${runLabel} · dáta © ${model.credit} · swsko.sk`;
                    const filename = `${model.id}-${layer}-${exportArea}-${(spec.run ?? manifest.run).slice(0, 13).replace(/[-:T]/g, "")}-${String(active).padStart(3, "0")}.png`;
                    const metadata: ModelImageMetadata = {
                      title: `${spec.label}${spec.unit ? ` (${spec.unit})` : ""}`,
                      model: model.name,
                      validAt: validTime(manifest, active, layer).toISOString(),
                      run: runLabel,
                      credit: model.credit,
                      area:
                        exportArea === "sk"
                          ? "Slovensko"
                          : exportArea === "region"
                            ? "Slovensko a okolie"
                            : "Európa",
                    };
                    setPlaying(false);
                    setExporting(true);
                    renderAladinPng({
                      frameUrl: url,
                      bounds,
                      viewBounds: selectedBounds as [[number, number], [number, number]],
                      spec,
                      caption,
                    })
                      .then((result) => setPreview({ ...result, filename, caption, metadata }))
                      .catch((e: unknown) =>
                        alert(e instanceof Error ? e.message : "Export zlyhal."),
                      )
                      .finally(() => setExporting(false));
                  }}
                >
                  {exporting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Stiahnuť obrázok
                </Button>
              ) : null}
            </span>
          </div>
          {isMax ? (
            <label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              Počítať od
              <select
                value={hours[0]}
                onChange={(e) => {
                  setPlaying(false);
                  setMaxFrom(Number(e.target.value));
                }}
                className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
              >
                {allHours.map((h) => {
                  const start = periodStart(allHours, h);
                  return (
                    <option key={h} value={h}>
                      {fmtValid(validTime(manifest, start, layer))} (+{start} h)
                    </option>
                  );
                })}
              </select>
              V každom bode ostáva najsilnejší náraz od tohto času po čas na posuvníku.
            </label>
          ) : null}
        </div>
      ) : null}

      {spec ? <Legend spec={spec} /> : null}
      {preview ? <AladinImagePreview preview={preview} onClose={() => setPreview(null)} /> : null}
    </>
  );
}
