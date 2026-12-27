import { makeIdw } from "@/lib/idw";
import { useSyncExternalStore } from "react";
import type { FeatureCollection } from "geojson";
import { polygonsOf, type Projection } from "@/lib/report-image";

/** Heat mapy: farebné škály, zdieľaný stav prepínača a kreslenie do exportovaného obrázka. */

export type HeatStops = [number, string][];
export type HeatKind =
  | "temp"
  | "wind"
  | "precip"
  | "reports"
  | "lightning"
  | "snow"
  | "pressure"
  | "pressureTrend"
  | "tempTrend";

export const HEAT_SCALES: Record<HeatKind, HeatStops> = {
  temp: [
    [-15, "#2B4CC9"],
    [-6, "#4FA3FF"],
    [0, "#7DE0C3"],
    [5, "#F5E35A"],
    [15, "#F7811E"],
    [30, "#E8141B"],
    [38, "#7A0A0A"],
  ],
  wind: [
    [5, "#1D4ED8"],
    [20, "#22D3EE"],
    [40, "#A3E635"],
    [65, "#FDE047"],
    [85, "#F97316"],
    [110, "#B91C1C"],
  ],
  precip: [
    [0, "#2E5A1C"],
    [5, "#22E61E"],
    [10, "#3FF0F0"],
    [30, "#1A1AE6"],
    [50, "#F01EF0"],
    [75, "#F01414"],
    [100, "#6E0A0A"],
  ],
  lightning: [
    [0.05, "#3A1C71"],
    [0.3, "#D76D77"],
    [0.6, "#FFAF7B"],
    [1, "#FFF3B0"],
  ],
  reports: [
    [0.05, "#1E3A8A"],
    [0.3, "#7C3AED"],
    [0.6, "#EC4899"],
    [1, "#FDE68A"],
  ],
  snow: [
    [0, "#64748B"],
    [1, "#BAE6FD"],
    [5, "#7DD3FC"],
    [10, "#38BDF8"],
    [20, "#3B82F6"],
    [40, "#6366F1"],
    [70, "#A855F7"],
    [100, "#E879F9"],
  ],
  /** tlak prepočítaný na hladinu mora (hPa): níže fialové a modré, výše žlté a oranžové */
  pressure: [
    [990, "#6D28D9"],
    [1000, "#2563EB"],
    [1008, "#22D3EE"],
    [1015, "#A3E635"],
    [1022, "#FACC15"],
    [1030, "#F97316"],
    [1040, "#B91C1C"],
  ],
  /** zmena tlaku za hodinu (hPa): pokles teplé farby, rast studené */
  pressureTrend: [
    [-3, "#B91C1C"],
    [-1.5, "#F97316"],
    [-0.5, "#FDE68A"],
    [0, "#E2E8F0"],
    [0.5, "#BAE6FD"],
    [1.5, "#3B82F6"],
    [3, "#4338CA"],
  ],
  /** zmena teploty za hodinu (°C): ochladenie modré, oteplenie červené */
  tempTrend: [
    [-3, "#6366F1"],
    [-1, "#3B82F6"],
    [-0.3, "#7DD3FC"],
    [0, "#94A3B8"],
    [0.3, "#FDBA74"],
    [1, "#F97316"],
    [3, "#EF4444"],
  ],
};

const PRESSURE_COLORS = ["#6D28D9", "#2563EB", "#22D3EE", "#A3E635", "#FACC15", "#F97316"];

/**
 * Škála tlaku podľa aktuálneho rozsahu: tlak sa nad Slovenskom líši zvyčajne
 * len o pár hPa, s pevnou škálou by bola celá mapa jednej farby. Rozsah je
 * aspoň 10 hPa, delený na 5 rovnakých celých krokov.
 */
export function pressureStops(values: number[]): HeatStops {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return HEAT_SCALES.pressure;
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const range = Math.max(10, Math.ceil((max - min + 2) / 5) * 5);
  const lo = Math.round((min + max) / 2 - range / 2);
  const step = range / 5;
  return PRESSURE_COLORS.map((c, i) => [lo + i * step, c]);
}

function rgb(h: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

export function colorAt(stops: HeatStops, v: number): [number, number, number] {
  if (v <= stops[0]![0]) return rgb(stops[0]![1]);
  for (let i = 1; i < stops.length; i++) {
    const [b, cb] = stops[i]!;
    if (v <= b) {
      const [a, ca] = stops[i - 1]!;
      const t = (v - a) / (b - a);
      const x = rgb(ca),
        y = rgb(cb);
      return [0, 1, 2].map((k) => Math.round(x[k]! + (y[k]! - x[k]!) * t)) as [
        number,
        number,
        number,
      ];
    }
  }
  return rgb(stops[stops.length - 1]![1]);
}

/* ---------- zdieľaný stav prepínača (mapa ↔ tlačidlo exportu) ---------- */

/** Predvolene „Plocha“ – okrem hlásení, kde ostávajú body. */
const DEFAULT: Record<HeatKind, boolean> = {
  temp: true,
  wind: true,
  precip: true,
  reports: false,
  lightning: true,
  snow: true,
  pressure: true,
  pressureTrend: true,
  tempTrend: true,
};
const state: Record<HeatKind, boolean> = { ...DEFAULT };
const listeners = new Set<() => void>();

export function setHeatMode(kind: HeatKind, on: boolean) {
  state[kind] = on;
  listeners.forEach((l) => l());
}
export function getHeatMode(kind: HeatKind) {
  return state[kind];
}
/** Prepínač Body / Plocha zdieľaný medzi mapou a exportom obrázka na tej istej stránke. */
export function useHeatMode(kind: HeatKind): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state[kind],
    () => DEFAULT[kind],
  );
  return [on, (v: boolean) => setHeatMode(kind, v)];
}

/* ---------- hodnoty staníc nad plochou (vietor, teplota) ---------- */

let mapValues = true;
const valueListeners = new Set<() => void>();

/** Zobraziť čísla staníc aj v režime „Plocha“? Zdieľané medzi mapami vetra a teploty. */
export function useMapValues(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(
    (cb) => {
      valueListeners.add(cb);
      return () => valueListeners.delete(cb);
    },
    () => mapValues,
    () => true,
  );
  return [
    on,
    (v: boolean) => {
      mapValues = v;
      valueListeners.forEach((l) => l());
    },
  ];
}

/* ---------- voľby stiahnutého obrázka ---------- */

export type ExportOptions = {
  /** Hodnoty staníc na mape (pri ploche sa dajú vypnúť – „len plocha"). */
  showValues: boolean;
  /** Karty s top stanicami / extrémami pod mapou. */
  showTop: boolean;
};

let exportOptions: ExportOptions = { showValues: true, showTop: true };
const optionListeners = new Set<() => void>();

export function getExportOptions(): ExportOptions {
  return exportOptions;
}
export function useExportOptions(): [ExportOptions, (patch: Partial<ExportOptions>) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      optionListeners.add(cb);
      return () => optionListeners.delete(cb);
    },
    () => exportOptions,
    () => exportOptions,
  );
  return [
    value,
    (patch) => {
      exportOptions = { ...exportOptions, ...patch };
      optionListeners.forEach((l) => l());
    },
  ];
}

/* ---------- kreslenie do plátna exportu ---------- */

/** Hodnoty staníc nad plochou (bez prekrývania, silnejšie hodnoty majú prednosť). */
export function drawValueLabels(
  ctx: CanvasRenderingContext2D,
  project: Projection,
  items: { lat: number; lon: number; v: number; text: string }[],
  kind: HeatKind,
) {
  const placed: { x: number; y: number }[] = [];
  ctx.save();
  ctx.font = "800 16px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const it of [...items].sort((a, b) => b.v - a.v)) {
    const [x, y] = project(it.lon, it.lat);
    if (placed.some((p) => Math.abs(p.x - x) < 44 && Math.abs(p.y - y) < 22)) continue;
    placed.push({ x, y });
    const w = ctx.measureText(it.text).width + 14;
    const [r, g, b] = colorAt(HEAT_SCALES[kind], it.v);
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 11, w, 22, 11);
    ctx.fillStyle = "rgba(7,11,20,0.82)";
    ctx.fill();
    ctx.strokeStyle = `rgb(${r},${g},${b})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(it.text, x, y + 1);
  }
  ctx.restore();
}

/** Farebná legenda plochy: pruh so zastávkami škály a hodnotami pod ním. */
export function drawHeatLegend(
  ctx: CanvasRenderingContext2D,
  kind: HeatKind,
  x: number,
  y: number,
  w: number,
  unit: string,
  textColor = "#cbd5e1",
  /** vlastná škála namiesto HEAT_SCALES[kind] (napr. tlak podľa aktuálneho rozsahu) */
  stopsOverride?: HeatStops,
) {
  const stops = stopsOverride ?? HEAT_SCALES[kind];
  const min = stops[0]![0],
    max = stops[stops.length - 1]![0];
  const h = 16;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  for (const [v, c] of stops) g.addColorStop((v - min) / (max - min), c);
  ctx.save();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = textColor;
  ctx.font = "600 15px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "top";
  stops.forEach(([v], i) => {
    const px = x + ((v - min) / (max - min)) * w;
    ctx.textAlign = i === 0 ? "left" : i === stops.length - 1 ? "right" : "center";
    ctx.fillText(i === stops.length - 1 ? `${v} ${unit}` : String(v), px, y + h + 6);
  });
  ctx.restore();
}

export type HeatPointLL = { lat: number; lon: number; v: number };

/**
 * Nakreslí heat mapu cez územie `geo` v projekcii exportu a znova obtiahne hranice okresov.
 * Volá sa po drawBaseMap a pred popiskami staníc.
 */
export function drawHeatOverlay(
  ctx: CanvasRenderingContext2D,
  geo: FeatureCollection,
  project: Projection,
  points: HeatPointLL[],
  kind: HeatKind,
  mode: "field" | "density" = "field",
  stopsOverride?: HeatStops,
  options: {
    /** obmedzenie výpočtu na výrez, keď `geo` siaha ďaleko za mapu */
    frame?: { south: number; west: number; north: number; east: number };
    /** ďalej od najbližšej stanice (km) farba postupne zmizne */
    maxKm?: number;
    /** obrys kreslený po ploche (predvolene `geo`) */
    outline?: FeatureCollection;
  } = {},
) {
  if (!points.length) return;
  const stops = stopsOverride ?? HEAT_SCALES[kind];

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const rings: [number, number][][] = [];
  for (const f of geo.features) {
    for (const ring of polygonsOf(f)) {
      const r = ring.map(([lon, lat]) => project(lon as number, lat as number));
      for (const [x, y] of r) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
      rings.push(r);
    }
  }
  if (options.frame) {
    const f = options.frame;
    const [fx0, fy0] = project(f.west, f.north);
    const [fx1, fy1] = project(f.east, f.south);
    minX = Math.max(minX, fx0);
    maxX = Math.min(maxX, fx1);
    minY = Math.max(minY, fy0);
    maxY = Math.min(maxY, fy1);
  }
  const W = Math.ceil(maxX - minX),
    H = Math.ceil(maxY - minY);
  if (W <= 0 || H <= 0) return;
  const pts = points.map((p) => {
    const [x, y] = project(p.lon, p.lat);
    return [x - minX, y - minY, p.v] as const;
  });

  const off = document.createElement("canvas");
  off.width = W;
  off.height = H;
  const o = off.getContext("2d")!;
  const img = o.createImageData(W, H);

  if (mode === "field") {
    const step = 4;
    const idw = makeIdw(pts);
    const c = points[0]!;
    const pxKm = Math.abs(project(c.lon, c.lat + 1 / 111)[1] - project(c.lon, c.lat)[1]);
    const maxPx = options.maxKm ? options.maxKm * pxKm : Infinity;
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const { value, near } = idw(x, y);
        const dist = Math.sqrt(near);
        const fade =
          dist <= maxPx * 0.6 ? 1 : Math.max(0, 1 - (dist - maxPx * 0.6) / (maxPx * 0.4));
        if (fade <= 0) continue;
        const alpha = Math.round(230 * fade);
        const [r, g, b] = colorAt(stops, value);
        for (let yy = 0; yy < step && y + yy < H; yy++)
          for (let xx = 0; xx < step && x + xx < W; xx++) {
            const i = ((y + yy) * W + x + xx) * 4;
            img.data[i] = r;
            img.data[i + 1] = g;
            img.data[i + 2] = b;
            img.data[i + 3] = alpha;
          }
      }
    }
    o.putImageData(img, 0, 0);
  } else {
    const radius = Math.max(10, W / 30);
    const acc = document.createElement("canvas");
    acc.width = W;
    acc.height = H;
    const a = acc.getContext("2d")!;
    const weight = Math.min(0.5, 6 / Math.sqrt(pts.length + 1));
    for (const [x, y, v] of pts) {
      const g = a.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, `rgba(0,0,0,${weight * (v || 1)})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      a.fillStyle = g;
      a.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    const dens = a.getImageData(0, 0, W, H);
    for (let i = 0; i < dens.data.length; i += 4) {
      const v = dens.data[i + 3]! / 255;
      if (v < 0.03) continue;
      const [r, g, b] = colorAt(stops, v);
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = Math.min(255, 70 + v * 200);
    }
    o.putImageData(img, 0, 0);
  }

  const outline = (list: [number, number][][]) => {
    ctx.beginPath();
    for (const r of list) {
      r.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    }
  };
  if (options.frame) {
    // Viac krajín vedľa seba: škáry medzi obrysmi na hraniciach zakryje ťah.
    const mask = document.createElement("canvas");
    mask.width = W;
    mask.height = H;
    const m = mask.getContext("2d")!;
    m.translate(-minX, -minY);
    const trace = (list: [number, number][][]) => {
      m.beginPath();
      for (const r of list) {
        r.forEach(([x, y], i) => (i ? m.lineTo(x, y) : m.moveTo(x, y)));
        m.closePath();
      }
    };
    for (const r of rings) {
      trace([r]);
      m.fill();
    }
    trace(rings);
    m.lineWidth = 5;
    m.lineJoin = "round";
    m.stroke();
    o.globalCompositeOperation = "destination-in";
    o.drawImage(mask, 0, 0);
    ctx.drawImage(off, minX, minY);
  } else {
    ctx.save();
    outline(rings);
    ctx.clip("evenodd");
    ctx.drawImage(off, minX, minY);
    ctx.restore();
  }
  ctx.save();
  outline(
    options.outline
      ? options.outline.features.flatMap((f) =>
          polygonsOf(f).map((ring) =>
            ring.map(([lon, lat]) => project(lon as number, lat as number)),
          ),
        )
      : rings,
  );
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}
