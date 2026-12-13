import MapFullscreen from "@/components/MapFullscreen";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  ImageOverlay,
  TileLayer,
  Pane,
  Polyline,
  GeoJSON,
  Tooltip,
  useMap,
  useMapEvents,
  Popup,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useQueries, useQuery } from "@tanstack/react-query";
import { contours } from "d3-contour";
import { ChevronDown, Download, Loader2, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LockToBounds, SkBorder } from "@/components/LockToBounds";
import {
  GPH_RANGE,
  GPH_STEP,
  LEVEL_RANGE,
  TEMP_STEP,
  UPPER_LEVELS,
  gphColor,
  UPPER_MODELS,
  UPPER_MODEL_LABEL,
  sampleGrid,
  tempColor,
  type UpperLevel,
  type UpperModel,
  type UpperTempData,
} from "@/lib/upper-temp";
import { fmtC } from "@/lib/format-num";
import { aladinBase } from "@/lib/aladin";

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function useBorders() {
  const [g, setG] = useState<GeoJSON.FeatureCollection | null>(null);
  useEffect(() => {
    fetch("/data/europe-borders.geojson")
      .then((r) => r.json())
      .then(setG)
      .catch(() => {});
  }, []);
  return g;
}

function upperTempOptions(model: UpperModel, level: UpperLevel) {
  return {
    queryKey: ["upper-temp", model, level],
    queryFn: async (): Promise<UpperTempData> => {
      // mriežky pripravuje GitHub Actions (scripts/upper) do verejného úložiska
      const res = await fetch(
        `${aladinBase()}/upper/${model}-${level}.json?t=${Math.floor(Date.now() / 300_000)}`,
      );
      if (!res.ok) throw new Error("Dáta modelu zatiaľ nie sú pripravené");
      return (await res.json()) as UpperTempData;
    },
    staleTime: 15 * 60_000,
    retry: 2,
    retryDelay: 5_000,
  };
}

function useUpperTemp(model: UpperModel, level: UpperLevel) {
  return useQuery(upperTempOptions(model, level));
}

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const invMercY = (y: number) => (360 / Math.PI) * Math.atan(Math.exp(y)) - 90;

/** Farebná plocha: teplota alebo geopotenciál (rovnaká paleta, iné rozsahy). */
type Fill = "temp" | "gph" | "none";
function fillScale(level: UpperLevel, fill: "temp" | "gph") {
  return fill === "temp"
    ? {
        range: LEVEL_RANGE[level],
        step: TEMP_STEP,
        tick: 6,
        unit: "°C",
        color: (v: number) => tempColor(level, v),
      }
    : {
        range: GPH_RANGE[level],
        step: GPH_STEP,
        tick: level === 500 ? 12 : 8,
        unit: "dam",
        color: (v: number) => gphColor(level, v),
      };
}

/** Renders the field into a Mercator-projected image matching Leaflet's projection. */
function renderField(
  d: UpperTempData,
  frame: number,
  w = 700,
  h = 600,
  fill: "temp" | "gph" = "temp",
) {
  const grids = fill === "temp" ? d.values : d.gph;
  const color = fillScale(d.level, fill).color;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  const img = ctx.createImageData(w, h);
  const s = d.lats[0],
    n = d.lats[d.lats.length - 1],
    wl = d.lons[0],
    el = d.lons[d.lons.length - 1];
  const yN = mercY(n),
    yS = mercY(s);
  for (let py = 0; py < h; py++) {
    const lat = invMercY(yN - ((py + 0.5) / h) * (yN - yS));
    for (let px = 0; px < w; px++) {
      const lon = wl + ((px + 0.5) / w) * (el - wl);
      const t = sampleGrid(d, frame, lat, lon, grids);
      const i = (py * w + px) * 4;
      if (t == null) continue;
      const [r, g, b] = color(t);
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

type Iso = { value: number; points: [number, number][] };
function isotherms(d: UpperTempData, frame: number): Iso[] {
  const grid = d.values[frame];
  if (!grid) return [];
  const [lo, hi] = LEVEL_RANGE[d.level];
  const levels: number[] = [];
  for (let t = Math.floor(lo / TEMP_STEP) * TEMP_STEP - 12; t <= hi + 10; t += TEMP_STEP)
    levels.push(t);
  return isolines(d, frame, grid, levels);
}

/** Izolínie po `step` pre ľubovoľné pole na mriežke modelu (geopotenciál, tlak). */
function isolinesStep(
  d: UpperTempData,
  frame: number,
  grid: (number | null)[] | undefined,
  step: number,
): Iso[] {
  if (!grid) return [];
  const vals = grid.filter((v): v is number => v != null);
  if (!vals.length) return [];
  const lo = Math.ceil(Math.min(...vals) / step) * step;
  const hi = Math.max(...vals);
  const levels: number[] = [];
  for (let v = lo; v <= hi; v += step) levels.push(v);
  return isolines(d, frame, grid, levels);
}

/** Pre každú hodnotu len jeden popis – na najdlhšom úseku čiary. */
function labelled(lines: Iso[]): Set<Iso> {
  const best = new Map<number, Iso>();
  for (const l of lines)
    if (l.points.length > 8 && (best.get(l.value)?.points.length ?? 0) < l.points.length)
      best.set(l.value, l);
  return new Set(best.values());
}

function isolines(
  d: UpperTempData,
  frame: number,
  grid: (number | null)[],
  levels: number[],
): Iso[] {
  const nx = d.lons.length,
    ny = d.lats.length;
  const dy = d.lats[1] - d.lats[0],
    dx = d.lons[1] - d.lons[0];
  return contours()
    .size([nx, ny])
    .thresholds(levels)(grid.map((v) => v ?? -Infinity))
    .flatMap((shape) =>
      shape.coordinates.flatMap((poly) =>
        poly.flatMap((ring) => {
          const lines: [number, number][][] = [];
          let line: [number, number][] = [];
          for (const [x, y] of ring) {
            const lat = d.lats[0] + (y - 0.5) * dy,
              lon = d.lons[0] + (x - 0.5) * dx;
            if (x <= 0 || y <= 0 || x >= nx || y >= ny || sampleGrid(d, frame, lat, lon) == null) {
              if (line.length > 1) lines.push(line);
              line = [];
            } else line.push([lat, lon]);
          }
          if (line.length > 1) lines.push(line);
          return lines.map((points) => ({ value: shape.value, points }));
        }),
      ),
    );
}

function FitEurope() {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(L.latLngBounds([36, -13], [69, 38]), { padding: [4, 4] });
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

function Legend({
  level,
  fill,
  className = "",
}: {
  level: UpperLevel;
  fill: "temp" | "gph";
  className?: string;
}) {
  const sc = fillScale(level, fill);
  const [lo, hi] = sc.range;
  const bands = Array.from(
    { length: Math.round((hi - lo) / sc.step) },
    (_, i) => lo + i * sc.step + sc.step / 2,
  );
  const ticks = Array.from(
    { length: Math.floor((hi - lo) / sc.tick) + 1 },
    (_, i) => lo + i * sc.tick,
  );
  return (
    <div className={className}>
      <div className="flex h-3 overflow-hidden rounded">
        {bands.map((t) => (
          <span
            key={t}
            className="flex-1"
            style={{ background: `rgb(${sc.color(t).join(",")})` }}
          />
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
          ? `Teplota v hladine ${level} hPa (°C) v pásoch po ${TEMP_STEP} °C, izotermy po ${TEMP_STEP} °C, 0 °C hrubšie`
          : `Geopotenciál hladiny ${level} hPa (dam) v pásoch po ${GPH_STEP} dam – nízke hodnoty (fialová, modrá) = studený vzduch a tlaková níž, vysoké (žltá, červená) = teplý vzduch a výšková výš`}
      </p>
    </div>
  );
}

type View = { s: number; n: number; w: number; e: number };
/** Vrstvy na obrázku – presne tie, ktoré sú zapnuté na mape. */
type ExportLayers = {
  fill: Fill;
  /** izotermy (len pri ploche teploty) */
  temp: Iso[] | null;
  gph: { lines: Iso[]; labels: Set<Iso> } | null;
  mslp: { lines: Iso[]; labels: Set<Iso> } | null;
};
async function exportImage(d: UpperTempData, frame: number, layers: ExportLayers, view: View) {
  const isos = layers.temp ?? [];
  // Export exactly the area currently visible on the map (Mercator, same aspect as the view).
  const W = 1600;
  const vN = mercY(view.n),
    vS = mercY(view.s);
  const MAPH = Math.round(
    Math.min(2000, Math.max(700, (W * (vN - vS)) / (((view.e - view.w) * Math.PI) / 180))),
  );
  const H = MAPH + (layers.fill !== "none" ? 320 : 190);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, W, H);
  const s = d.lats[0],
    n = d.lats[d.lats.length - 1],
    wl = d.lons[0],
    el = d.lons[d.lons.length - 1];
  const top = 110;
  const px = (lon: number) => ((lon - view.w) / (view.e - view.w)) * W;
  const py = (lat: number) => top + ((vN - mercY(lat)) / (vN - vS)) * MAPH;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, top, W, MAPH);
  ctx.clip();
  const fx0 = px(wl),
    fx1 = px(el),
    fy0 = py(n),
    fy1 = py(s);
  const zoomK = Math.max(1, (el - wl) / (view.e - view.w));
  ctx.imageSmoothingEnabled = false;
  if (layers.fill !== "none") {
    ctx.drawImage(
      renderField(
        d,
        frame,
        Math.min(2400, Math.round(800 * zoomK)),
        Math.min(2000, Math.round(650 * zoomK)),
        layers.fill,
      ),
      fx0,
      fy0,
      fx1 - fx0,
      fy1 - fy0,
    );
  } else {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, top, W, MAPH); // bez plochy neutrálne pozadie
  }
  // Isotherms first (dark, thin), then borders on top in a contrasting light dashed style so they never blend.
  for (const iso of isos) {
    ctx.strokeStyle = iso.value === 0 ? "rgba(255,255,255,0.95)" : "rgba(15,23,42,0.55)";
    ctx.lineWidth = iso.value === 0 ? 2.6 : 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    iso.points.forEach(([lat, lon], i) =>
      i ? ctx.lineTo(px(lon), py(lat)) : ctx.moveTo(px(lon), py(lat)),
    );
    ctx.stroke();
  }
  try {
    const geo = await fetch("/data/europe-borders.geojson").then((r) => r.json());
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 0.9;
    ctx.setLineDash([5, 3]);
    for (const f of geo.features ?? []) {
      const g = f.geometry;
      if (!g) continue;
      const lines: number[][][] =
        g.type === "LineString"
          ? [g.coordinates]
          : g.type === "MultiLineString"
            ? g.coordinates
            : g.type === "Polygon"
              ? g.coordinates
              : g.type === "MultiPolygon"
                ? g.coordinates.flat()
                : [];
      for (const line of lines) {
        ctx.beginPath();
        line.forEach(([lon, lat], i) =>
          i ? ctx.lineTo(px(lon), py(lat)) : ctx.moveTo(px(lon), py(lat)),
        );
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  } catch {
    /* borders optional */
  }
  // hranica SK – rovnako zvýraznená ako na mape
  try {
    const { outlineOf } = await import("@/lib/geo-outline");
    const sk = outlineOf(await fetch("/data/sk-districts.geojson").then((r) => r.json()));
    for (const [color, width] of [
      ["rgba(11,16,32,0.6)", 5],
      ["#ffffff", 2.4],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash([]);
      for (const f of sk.features) {
        const g = f.geometry as { type: string; coordinates: unknown };
        const lines: number[][][] =
          g.type === "LineString"
            ? [g.coordinates as number[][]]
            : g.type === "MultiLineString" || g.type === "Polygon"
              ? (g.coordinates as number[][][])
              : g.type === "MultiPolygon"
                ? (g.coordinates as number[][][][]).flat()
                : [];
        for (const line of lines) {
          ctx.beginPath();
          line.forEach(([lon, lat], i) =>
            i ? ctx.lineTo(px(lon!), py(lat!)) : ctx.moveTo(px(lon!), py(lat!)),
          );
          ctx.stroke();
        }
      }
    }
  } catch {
    /* hranica SK je voliteľná */
  }
  const drawLines = (
    set: { lines: Iso[]; labels: Set<Iso> },
    color: string,
    width: (v: number) => number,
    dash: number[],
  ) => {
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    for (const l of set.lines) {
      ctx.lineWidth = width(l.value);
      ctx.beginPath();
      l.points.forEach(([lat, lon], i) =>
        i ? ctx.lineTo(px(lon), py(lat)) : ctx.moveTo(px(lon), py(lat)),
      );
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const l of set.labels) {
      const [lat, lon] = l.points[Math.floor(l.points.length / 2)]!;
      const x = px(lon),
        y = py(lat),
        t = String(l.value);
      // len číslo s bielym lemom (bez podkladového štvorca)
      ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.strokeText(t, x, y + 1);
      ctx.fillStyle = "#0f172a";
      ctx.fillText(t, x, y + 1);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  };
  // geopotenciál: tmavé čiary nad teplotou, svetlé na neutrálnom pozadí
  if (layers.gph)
    drawLines(layers.gph, layers.fill !== "none" ? "#0b1020" : "#e2e8f0", () => 2.4, []);
  if (layers.mslp) drawLines(layers.mslp, "#ffffff", (v) => (v === 1015 ? 2.8 : 1.8), [9, 6]);
  ctx.restore();
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, W, top);
  ctx.fillRect(0, top + MAPH, W, H - top - MAPH);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 44px system-ui, sans-serif";
  const parts = [
    layers.fill === "temp" ? `Teplota ${d.level} hPa` : null,
    layers.fill === "gph" || layers.gph
      ? `${layers.fill === "temp" ? "geopotenciál" : `Geopotenciál ${d.level} hPa`}`
      : null,
    layers.mslp ? "tlak pri zemi" : null,
  ]
    .filter(Boolean)
    .join(" + ");
  ctx.fillText(
    `${parts.charAt(0).toUpperCase()}${parts.slice(1)} · ${UPPER_MODEL_LABEL[d.model]}`,
    40,
    62,
  );
  ctx.font = "26px system-ui, sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(`Platnosť: ${fmtTime(d.times[frame])}`, 40, 96);
  const lx = 40,
    lw = W - 80,
    ly = top + MAPH + 50;
  const notes = [
    layers.gph
      ? `${layers.fill !== "none" ? "čierne" : "svetlé"} čiary: geopotenciál po 4 dam`
      : null,
    layers.mslp ? "biele prerušované: tlak pri zemi po 5 hPa" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const source = "GFS © NOAA · ECMWF IFS open data (CC BY 4.0) · ICON © DWD";
  if (layers.fill === "none") {
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "24px system-ui, sans-serif";
    ctx.fillText(notes, lx, ly);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "22px system-ui, sans-serif";
    ctx.fillText(source, lx, ly + 50);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillText("Severe Weather Slovakia · swsko.sk", W - 40, ly + 50);
  } else {
    const sc = fillScale(d.level, layers.fill);
    const [lo, hi] = sc.range;
    const nBands = Math.round((hi - lo) / sc.step);
    const bandW = lw / nBands;
    for (let i = 0; i < nBands; i++) {
      ctx.fillStyle = `rgb(${sc.color(lo + i * sc.step + sc.step / 2).join(",")})`;
      ctx.fillRect(lx + i * bandW, ly, Math.ceil(bandW), 30);
    }
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "22px system-ui, sans-serif";
    ctx.textAlign = "center";
    for (let t = lo; t <= hi; t += sc.tick)
      ctx.fillText(`${t}`, lx + ((t - lo) / (hi - lo)) * lw, ly + 60);
    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "22px system-ui, sans-serif";
    const fillNote =
      layers.fill === "temp"
        ? `°C · pásy a izotermy po ${TEMP_STEP} °C`
        : `dam · geopotenciál v pásoch po ${GPH_STEP} dam`;
    ctx.fillText(`${fillNote}${notes ? ` · ${notes}` : ""}`, lx, ly + 100);
    ctx.fillText(source, lx, ly + 135);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillText("Severe Weather Slovakia · swsko.sk", W - 40, ly + 135);
  }
  const kind = [
    layers.fill === "temp" && "teplota",
    (layers.fill === "gph" || layers.gph) && "geopotencial",
    layers.mslp && "tlak",
  ]
    .filter(Boolean)
    .join("-");
  const a = document.createElement("a");
  a.download = `sws-${kind}-${d.level}hpa-${d.model}-${d.times[frame].slice(0, 13).replace(/[-T:]/g, "")}.png`;
  a.href = c.toDataURL("image/png");
  a.click();
}

export default function UpperTempMap() {
  const [level, setLevel] = useState<UpperLevel>(850);
  const [model, setModel] = useState<UpperModel>("gfs");
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [probe, setProbe] = useState<L.LatLng | null>(null);
  const [fill, setFill] = useState<Fill>("temp");
  // na úzkej obrazovke menej popisov izoterm (inak sa prekrývajú)
  const [narrow] = useState(() => typeof window !== "undefined" && window.innerWidth < 640);
  const borders = useBorders();
  const mapRef = useRef<L.Map | null>(null);
  const grab = useMemo(
    () => (m: L.Map) => {
      mapRef.current = m;
    },
    [],
  );
  const q = useUpperTemp(model, level);
  const comparisonModels = UPPER_MODELS.filter((m) => m !== model);
  const comparisons = useQueries({
    queries: comparisonModels.map((m) => ({
      ...upperTempOptions(m, level),
      enabled: probe !== null,
    })),
  });
  const d = q.data;
  const count = d?.times.length ?? 0;
  // po načítaní modelu začni pri aktuálnom čase (mriežky začínajú behom modelu)
  const startedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!d || startedFor.current === `${d.model}-${d.times[0]}`) return;
    startedFor.current = `${d.model}-${d.times[0]}`;
    const now = Date.now() - 90 * 60_000;
    const i = d.times.findIndex((t) => Date.parse(t) >= now);
    setFrame(i < 0 ? 0 : i);
  }, [d]);
  const f = Math.min(frame, Math.max(0, count - 1));

  const timer = useRef<number>(0);
  useEffect(() => {
    if (!playing || count < 2) return;
    timer.current = window.setInterval(() => setFrame((i) => (i + 1) % count), 900);
    return () => window.clearInterval(timer.current);
  }, [playing, count]);

  // bez geopotenciálu v dátach (starší súbor) ostáva plocha teploty
  const activeFill: Fill = fill === "gph" && !d?.gph ? "temp" : fill;
  const showTemp = activeFill === "temp";
  const imageUrl = useMemo(
    () => (d && activeFill !== "none" ? renderField(d, f, 700, 600, activeFill).toDataURL() : null),
    [d, f, activeFill],
  );
  const isos = useMemo(() => (d && showTemp ? isotherms(d, f) : []), [d, f, showTemp]);
  const [showGph, setShowGph] = useState(true);
  const [showMslp, setShowMslp] = useState(false);
  const gphLines = useMemo(
    () => (d && showGph ? isolinesStep(d, f, d.gph?.[f], 4) : []),
    [d, f, showGph],
  );
  const mslpLines = useMemo(
    () => (d && showMslp ? isolinesStep(d, f, d.mslp?.[f], 5) : []),
    [d, f, showMslp],
  );
  const gphLabels = useMemo(() => labelled(gphLines), [gphLines]);
  const mslpLabels = useMemo(() => labelled(mslpLines), [mslpLines]);
  const lats = d?.lats,
    lons = d?.lons;
  // stabilná referencia – zámok mapy sa neprepočítava pri každom snímku animácie
  const bounds = useMemo<[[number, number], [number, number]] | null>(
    () =>
      lats && lons
        ? [
            [lats[0], lons[0]],
            [lats[lats.length - 1], lons[lons.length - 1]],
          ]
        : null,
    [lats?.[0], lats?.[lats.length - 1], lons?.[0], lons?.[lons.length - 1]], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const probeVals =
    probe && d
      ? UPPER_MODELS.map((m) => {
          const src = m === model ? d : comparisons[comparisonModels.indexOf(m)]?.data;
          const idx = src ? src.times.indexOf(d.times[f]) : -1;
          return { m, v: src && idx >= 0 ? sampleGrid(src, idx, probe.lat, probe.lng) : null };
        })
      : [];

  const exportBtn = (
    <Button
      size="sm"
      variant="outline"
      disabled={!d || (activeFill === "none" && !gphLines.length && !mslpLines.length)}
      onClick={() => {
        if (!d) return;
        const b = mapRef.current?.getBounds();
        const view = b
          ? {
              s: Math.max(-85, b.getSouth()),
              n: Math.min(85, b.getNorth()),
              w: b.getWest(),
              e: b.getEast(),
            }
          : {
              s: d.lats[0],
              n: d.lats[d.lats.length - 1],
              w: d.lons[0],
              e: d.lons[d.lons.length - 1],
            };
        void exportImage(
          d,
          f,
          {
            fill: activeFill,
            temp: showTemp ? isos : null,
            gph: gphLines.length ? { lines: gphLines, labels: gphLabels } : null,
            mslp: mslpLines.length ? { lines: mslpLines, labels: mslpLabels } : null,
          },
          view,
        );
      }}
    >
      <Download className="mr-1 h-4 w-4" /> Stiahnuť obrázok
    </Button>
  );
  const fillLabel = { temp: "Teplota", gph: "Geopotenciál", none: "Bez plochy" }[activeFill];
  const layerSummary = [
    fillLabel,
    showGph && d?.gph ? "čiary geopot." : null,
    showMslp && d?.mslp ? "tlak" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const layerControls = (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className="flex flex-wrap items-center rounded-lg border border-border p-0.5"
        aria-label="Farebná plocha"
      >
        <span className="px-2 text-xs text-muted-foreground">Plocha</span>
        {(
          [
            ["temp", "Teplota"],
            ["gph", "Geopotenciál"],
            ["none", "Bez plochy"],
          ] as const
        ).map(([k, label]) => (
          <Button
            key={k}
            size="sm"
            variant={activeFill === k ? "default" : "ghost"}
            aria-pressed={activeFill === k}
            disabled={k === "gph" && !!d && !d.gph}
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
        <Button
          size="sm"
          variant={showGph ? "default" : "ghost"}
          aria-pressed={showGph}
          disabled={!!d && !d.gph}
          onClick={() => setShowGph((v) => !v)}
        >
          Geopotenciál
        </Button>
        <Button
          size="sm"
          variant={showMslp ? "default" : "ghost"}
          aria-pressed={showMslp}
          disabled={!!d && !d.mslp}
          onClick={() => setShowMslp((v) => !v)}
        >
          Tlak pri zemi
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* mobil: hladina a model v jednom riadku, vrstvy pod „Vrstvy ▾“ */}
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
          {UPPER_MODELS.map((m) => (
            <Button
              key={m}
              size="sm"
              variant={m === model ? "default" : "ghost"}
              className="px-2 sm:px-3"
              onClick={() => setModel(m)}
            >
              {UPPER_MODEL_LABEL[m]}
            </Button>
          ))}
        </div>
        <div className="hidden sm:contents">{layerControls}</div>
        <div className="ml-auto hidden sm:block">{exportBtn}</div>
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
          maxZoom={9}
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
            maxZoom={9}
          />
          <Pane name="iso" style={{ zIndex: 450 }} />
          {imageUrl && bounds && <ImageOverlay url={imageUrl} bounds={bounds} opacity={0.92} />}
          {borders && (
            <GeoJSON
              data={borders}
              pane="iso"
              interactive={false}
              style={{ color: "#0f172a", weight: 0.5, opacity: 0.3, fill: false }}
            />
          )}
          {isos.map((line, i) => (
            <Polyline
              key={`${f}-${line.value}-${i}`}
              pane="iso"
              positions={line.points}
              interactive={false}
              pathOptions={{
                color: line.value === 0 ? "#ffffff" : "#1f2937",
                weight: line.value === 0 ? 2 : 0.7,
                opacity: 0.55,
              }}
            >
              {line.value % (narrow ? 8 : 4) === 0 && line.points.length > 6 && (
                <Tooltip permanent direction="center" className="europe-isobar-label">
                  {line.value}
                </Tooltip>
              )}
            </Polyline>
          ))}
          {gphLines.map((line, i) => (
            <Polyline
              key={`g-${f}-${line.value}-${i}`}
              pane="iso"
              positions={line.points}
              interactive={false}
              pathOptions={{
                color: activeFill !== "none" ? "#0b1020" : "#f8fafc",
                weight: 1.8,
                opacity: 0.85,
              }}
            >
              {gphLabels.has(line) && (
                <Tooltip permanent direction="center" className="europe-isobar-label">
                  {line.value}
                </Tooltip>
              )}
            </Polyline>
          ))}
          {mslpLines.map((line, i) => (
            <Polyline
              key={`p-${f}-${line.value}-${i}`}
              pane="iso"
              positions={line.points}
              interactive={false}
              pathOptions={{
                color: "#ffffff",
                weight: line.value === 1015 ? 2 : 1.3,
                opacity: 0.9,
                dashArray: "6 4",
              }}
            >
              {mslpLabels.has(line) && (
                <Tooltip permanent direction="center" className="europe-isobar-label">
                  {line.value}
                </Tooltip>
              )}
            </Polyline>
          ))}
          {probe && d && (
            <Popup position={probe} eventHandlers={{ remove: () => setProbe(null) }}>
              <div className="text-xs">
                <b>
                  {level} hPa · {fmtTime(d.times[f])}
                </b>
                {probeVals.map(({ m, v }) => (
                  <div key={m}>
                    {UPPER_MODEL_LABEL[m]}: {v == null ? "—" : `${fmtC(v)}`}
                  </div>
                ))}
              </div>
            </Popup>
          )}
          <SkBorder zIndex={460} />
          {bounds && <LockToBounds bounds={bounds} loose />}
          <MapFullscreen />
        </MapContainer>
        {!d && (
          <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center gap-2 bg-background/60 text-sm">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <span>
              {q.error ? `${(q.error as Error).message} — skúšam znova…` : "Načítavam model…"}
            </span>
          </div>
        )}
      </div>

      {d && (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-card/40 p-2">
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
            className="flex-1 accent-primary"
            aria-label="Čas predpovede"
          />
          <span className="w-40 text-right text-xs tabular-nums">
            {fmtTime(d.times[f])}{" "}
            <span className="text-muted-foreground">
              (
              {(() => {
                const h = Math.round((Date.parse(d.times[f]) - Date.now()) / 3_600_000);
                return h >= 0 ? `+${h}` : `${h}`;
              })()}{" "}
              h)
            </span>
          </span>
        </div>
      )}

      <div className="flex justify-end sm:hidden">{exportBtn}</div>

      {d?.fetchedAt && Date.now() - Date.parse(d.fetchedAt) > 6 * 60 * 60_000 && (
        <p className="text-xs text-muted-foreground">
          Zobrazená uložená predpoveď · dáta stiahnuté {fmtTime(d.fetchedAt)}. Novšie dáta sa
          obnovia podľa dostupnosti zdroja.
        </p>
      )}
      {activeFill !== "none" ? <Legend level={level} fill={activeFill} /> : null}
      {(showGph && d?.gph) || (showMslp && d?.mslp) ? (
        <p className="-mt-2 text-[11px] text-muted-foreground">
          {showGph && d?.gph
            ? `${activeFill !== "none" ? "Čierne" : "Svetlé"} čiary: geopotenciál ${level} hPa po 4 dam. `
            : ""}
          {showMslp && d?.mslp
            ? "Biele prerušované: tlak prepočítaný na hladinu mora po 5 hPa."
            : ""}
        </p>
      ) : null}
    </div>
  );
}
