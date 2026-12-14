// Vykresľovanie výškových máp na canvas – spoločné pre živú mapu aj sťahovaný obrázok.
// Plocha aj izolínie vychádzajú zo spojitých polí (bilineárna interpolácia, marching squares),
// nie z farebných pásov; čiary sa nezjednodušujú.
import { contours } from "d3-contour";
import {
  GPH_STEP,
  TEMP_STEP,
  gphColor,
  sampleField,
  tempColor,
  type UpperFrame,
  type UpperGrid,
  type UpperLevel,
} from "@/lib/upper-temp";

export type FillKind = "gph" | "temp" | "none";
export type LineKind = "msl" | "gph" | "temp";
export type View = { w: number; e: number; n: number; s: number };
/** Izolínia: hodnota a body [lat, lon, lat, lon, …]. */
export type IsoLine = { value: number; pts: Float64Array };
export type Isolines = Record<LineKind, IsoLine[] | null>;

/** Intervaly izolínií (Wetterzentrale: geopotenciál 4 dam, tlak 5 hPa). */
export const LINE_STEP = { gph: 4, msl: 5 } as const;
/** Izotermy: pri ploche teploty po 2 °C (hranice pásov), inak po 4 °C. */
export const tempLineStep = (fill: FillKind) => (fill === "temp" ? TEMP_STEP : 4);

export const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
export const invMercY = (y: number) => (360 / Math.PI) * Math.atan(Math.exp(y)) - 90;

function range(f: Float32Array): [number, number] | null {
  let lo = Infinity,
    hi = -Infinity;
  for (const v of f)
    if (Number.isFinite(v)) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  return lo <= hi ? [lo, hi] : null;
}

/** Izolínie po `step` zo spojitého poľa (marching squares s lineárnou interpoláciou). */
export function isolines(g: UpperGrid, f: Float32Array, step: number): IsoLine[] {
  const r = range(f);
  if (!r) return [];
  const levels: number[] = [];
  for (let v = Math.ceil(r[0] / step) * step; v <= r[1]; v += step) levels.push(v);
  const out: IsoLine[] = [];
  const e = 1e-6;
  for (const shape of contours().size([g.nx, g.ny]).thresholds(levels)(f as unknown as number[])) {
    for (const poly of shape.coordinates)
      for (const ring of poly) {
        // okraj mriežky nie je izolínia – ring sa tam rozdelí na samostatné čiary
        let cur: number[] = [];
        const flush = () => {
          if (cur.length >= 4) out.push({ value: shape.value, pts: Float64Array.from(cur) });
          cur = [];
        };
        for (const [x, y] of ring) {
          if (x < 0.5 - e || y < 0.5 - e || x > g.nx - 0.5 + e || y > g.ny - 0.5 + e) {
            flush();
            continue;
          }
          cur.push(g.lat0 + (y - 0.5) * g.d, g.lon0 + (x - 0.5) * g.d);
        }
        flush();
      }
  }
  return out;
}

export function frameIsolines(
  g: UpperGrid,
  fr: UpperFrame,
  on: Record<LineKind, boolean>,
  fill: FillKind,
): Isolines {
  return {
    msl: on.msl ? isolines(g, fr.msl, LINE_STEP.msl) : null,
    gph: on.gph ? isolines(g, fr.gh, LINE_STEP.gph) : null,
    temp: on.temp ? isolines(g, fr.t, tempLineStep(fill)) : null,
  };
}

/** Farebná stupnica plochy. */
export function fillColor(level: UpperLevel, fill: "gph" | "temp") {
  return fill === "temp"
    ? { color: (v: number) => tempColor(level, v), step: TEMP_STEP }
    : { color: (v: number) => gphColor(level, v), step: GPH_STEP };
}

export type DrawOpts = {
  /** rozmer mapy v CSS px (súradnice kreslenia) */
  W: number;
  H: number;
  view: View;
  grid: UpperGrid;
  frame: UpperFrame;
  level: UpperLevel;
  fill: FillKind;
  lines: Isolines;
  /** hranice štátov a pobrežia [[lon, lat], …] */
  borders?: number[][][] | null;
  /** hranica SK (na živej mape ju kreslí Leaflet) */
  sk?: number[][][] | null;
  /** násobok hrúbky čiar a písma (export) */
  k?: number;
  /** podklad pod plochou (export) */
  background?: string;
};

/** Vykreslí mapu do ctx v oblasti 0…W × 0…H (transformáciu, napr. DPR, nastaví volajúci). */
export function drawUpper(ctx: CanvasRenderingContext2D, o: DrawOpts) {
  const k = o.k ?? 1;
  const { W, H, view } = o;
  const yN = mercY(view.n),
    yS = mercY(view.s);
  const px = (lon: number) => ((lon - view.w) / (view.e - view.w)) * W;
  const py = (lat: number) => ((yN - mercY(lat)) / (yN - yS)) * H;

  if (o.background) {
    ctx.fillStyle = o.background;
    ctx.fillRect(0, 0, W, H);
  }
  if (o.fill !== "none") drawFill(ctx, o, yN, yS);

  const onFill = o.fill !== "none";
  // hranice štátov a pobrežia – výrazné, ale pod izolíniami
  if (o.borders) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.strokeStyle = onFill ? "rgba(10,12,20,0.9)" : "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1 * k;
    ctx.beginPath();
    for (const line of o.borders)
      line.forEach(([lon, lat], i) =>
        i ? ctx.lineTo(px(lon!), py(lat!)) : ctx.moveTo(px(lon!), py(lat!)),
      );
    ctx.stroke();
    ctx.restore();
  }

  type Style = {
    color: string;
    width: (v: number) => number;
    dash: number[];
    text: string;
    halo: string;
    spacing: number;
  };
  const styles: Record<LineKind, Style> = {
    // tlak na hladine mora: plné biele izobary
    msl: {
      color: "rgba(255,255,255,0.95)",
      width: () => 1.3,
      dash: [],
      text: "#ffffff",
      halo: "rgba(0,0,0,0.7)",
      spacing: 300,
    },
    // geopotenciál: tenké izohypsy (~1 px)
    gph: onFill
      ? {
          color: "rgba(8,10,18,0.9)",
          width: () => 1,
          dash: [],
          text: "#05070d",
          halo: "rgba(255,255,255,0.75)",
          spacing: 280,
        }
      : {
          color: "rgba(250,250,250,0.9)",
          width: () => 1,
          dash: [],
          text: "#ffffff",
          halo: "rgba(0,0,0,0.7)",
          spacing: 280,
        },
    // teplota: sivé prerušované izotermy, 0 °C hrubšie
    temp: {
      color: "rgba(215,219,226,0.95)",
      width: (v) => (v === 0 ? 1.8 : 1),
      dash: [5, 3],
      text: "#e5e7eb",
      halo: "rgba(0,0,0,0.7)",
      spacing: 320,
    },
  };

  // projekcia čiar raz – na kreslenie aj popisy
  const projected: { kind: LineKind; value: number; xy: Float32Array }[] = [];
  for (const kind of ["temp", "gph", "msl"] as LineKind[]) {
    const ls = o.lines[kind];
    if (!ls) continue;
    const st = styles[kind];
    ctx.save();
    ctx.strokeStyle = st.color;
    ctx.setLineDash(st.dash.map((d) => d * k));
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const l of ls) {
      const n = l.pts.length / 2;
      const xy = new Float32Array(n * 2);
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      for (let i = 0; i < n; i++) {
        const x = px(l.pts[2 * i + 1]!),
          y = py(l.pts[2 * i]!);
        xy[2 * i] = x;
        xy[2 * i + 1] = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      if (maxX < 0 || minX > W || maxY < 0 || minY > H) continue;
      projected.push({ kind, value: l.value, xy });
      ctx.lineWidth = st.width(l.value) * k;
      strokeSmooth(ctx, xy);
    }
    ctx.restore();
  }

  if (o.sk) {
    ctx.save();
    ctx.lineJoin = "round";
    for (const [color, width] of [
      ["rgba(11,16,32,0.6)", 3.6],
      ["#ffffff", 1.7],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * k;
      ctx.beginPath();
      for (const line of o.sk)
        line.forEach(([lon, lat], i) =>
          i ? ctx.lineTo(px(lon!), py(lat!)) : ctx.moveTo(px(lon!), py(lat!)),
        );
      ctx.stroke();
    }
    ctx.restore();
  }

  // popisy pozdĺž čiar s detekciou kolízií (poradie = priorita: tlak, geopotenciál, teplota)
  const font = 11 * k;
  ctx.save();
  ctx.font = `600 ${font}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const boxes: [number, number, number, number][] = [];
  const pad = 2 * k;
  const free = (b: [number, number, number, number]) =>
    !boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  for (const kind of ["msl", "gph", "temp"] as LineKind[]) {
    const st = styles[kind];
    for (const l of projected) {
      if (l.kind !== kind) continue;
      const text = String(Math.round(l.value));
      const tw = ctx.measureText(text).width;
      placeAlong(l.xy, st.spacing * k, tw + 6 * k, (x, y, a) => {
        const c = Math.abs(Math.cos(a)),
          s = Math.abs(Math.sin(a));
        const hw = (tw * c + font * s) / 2 + pad,
          hh = (tw * s + font * c) / 2 + pad;
        const b: [number, number, number, number] = [x - hw, y - hh, x + hw, y + hh];
        if (b[0] < 2 || b[1] < 2 || b[2] > W - 2 || b[3] > H - 2 || !free(b)) return false;
        boxes.push(b);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.lineWidth = 3 * k;
        ctx.strokeStyle = st.halo;
        ctx.strokeText(text, 0, 0.5 * k);
        ctx.fillStyle = st.text;
        ctx.fillText(text, 0, 0.5 * k);
        ctx.restore();
        return true;
      });
    }
  }
  ctx.restore();
}

/** Čiara cez stredy úsekov (kvadratické krivky) – len vykreslenie, body ostávajú. */
function strokeSmooth(ctx: CanvasRenderingContext2D, xy: Float32Array) {
  const n = xy.length / 2;
  if (n < 2) return;
  ctx.beginPath();
  ctx.moveTo(xy[0]!, xy[1]!);
  for (let i = 1; i < n - 1; i++) {
    const x = xy[2 * i]!,
      y = xy[2 * i + 1]!;
    ctx.quadraticCurveTo(x, y, (x + xy[2 * i + 2]!) / 2, (y + xy[2 * i + 3]!) / 2);
  }
  ctx.lineTo(xy[2 * n - 2]!, xy[2 * n - 1]!);
  ctx.stroke();
}

/** Kandidáti na popis po `spacing` px pozdĺž čiary; len na rovných úsekoch, text vždy hore. */
function placeAlong(
  xy: Float32Array,
  spacing: number,
  len: number,
  tryPlace: (x: number, y: number, angle: number) => boolean,
) {
  const n = xy.length / 2;
  const cum = new Float32Array(n);
  for (let i = 1; i < n; i++)
    cum[i] = cum[i - 1]! + Math.hypot(xy[2 * i]! - xy[2 * i - 2]!, xy[2 * i + 1]! - xy[2 * i - 1]!);
  const total = cum[n - 1]!;
  if (total < len * 2.5) return;
  const at = (s: number): [number, number] => {
    let lo = 0,
      hi = n - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (cum[m]! < s) lo = m;
      else hi = m;
    }
    const seg = cum[hi]! - cum[lo]! || 1;
    const t = Math.min(1, Math.max(0, (s - cum[lo]!) / seg));
    return [
      xy[2 * lo]! + (xy[2 * hi]! - xy[2 * lo]!) * t,
      xy[2 * lo + 1]! + (xy[2 * hi + 1]! - xy[2 * lo + 1]!) * t,
    ];
  };
  const count = Math.max(1, Math.floor(total / spacing));
  const offset = (total - (count - 1) * spacing) / 2;
  // pri neúspechu (kolízia, oblúk) skúsi posunúť popis o štvrtinu rozostupu
  for (let c = 0; c < count; c++)
    for (const shift of [0, 0.25, -0.25, 0.5, -0.5]) {
      const s = offset + c * spacing + shift * Math.min(spacing, total) * 0.5;
      if (s < len / 2 || s > total - len / 2) continue;
      const [x1, y1] = at(s - len / 2),
        [x2, y2] = at(s + len / 2),
        [x, y] = at(s);
      // rovnosť úseku: tetiva aspoň 92 % dĺžky oblúka
      if (Math.hypot(x2 - x1, y2 - y1) < len * 0.92) continue;
      let a = Math.atan2(y2 - y1, x2 - x1);
      if (a > Math.PI / 2) a -= Math.PI;
      if (a < -Math.PI / 2) a += Math.PI;
      if (tryPlace(x, y, a)) break;
    }
}

/** Plocha: bilineárne vzorkovanie spojitého poľa v každom pixeli. */
function drawFill(ctx: CanvasRenderingContext2D, o: DrawOpts, yN: number, yS: number) {
  const fill = o.fill as "gph" | "temp";
  const W = Math.max(1, Math.round(o.W)),
    H = Math.max(1, Math.round(o.H));
  const f = fill === "temp" ? o.frame.t : o.frame.gh;
  const { color, step } = fillColor(o.level, fill);
  const g = o.grid;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const cx = c.getContext("2d");
  if (!cx) return;
  const img = cx.createImageData(W, H);
  const data = img.data;
  const lut = new Map<number, [number, number, number]>();
  const gx = new Float32Array(W);
  for (let x = 0; x < W; x++)
    gx[x] = (o.view.w + ((x + 0.5) / W) * (o.view.e - o.view.w) - g.lon0) / g.d;
  for (let y = 0; y < H; y++) {
    const lat = invMercY(yN - ((y + 0.5) / H) * (yN - yS));
    const fy = (lat - g.lat0) / g.d;
    if (fy < 0 || fy > g.ny - 1) continue;
    const y0 = Math.min(Math.floor(fy), g.ny - 2),
      wy = fy - y0;
    const row = y0 * g.nx;
    for (let x = 0; x < W; x++) {
      const fx = gx[x]!;
      if (fx < 0 || fx > g.nx - 1) continue;
      const x0 = Math.min(Math.floor(fx), g.nx - 2),
        wx = fx - x0;
      const i = row + x0;
      const v =
        (f[i]! * (1 - wx) + f[i + 1]! * wx) * (1 - wy) +
        (f[i + g.nx]! * (1 - wx) + f[i + g.nx + 1]! * wx) * wy;
      if (!Number.isFinite(v)) continue;
      const band = Math.floor(v / step);
      let rgb = lut.get(band);
      if (!rgb) lut.set(band, (rgb = color(band * step + step / 2)));
      const p = (y * W + x) * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(c, 0, 0, o.W, o.H);
  ctx.restore();
}

/** Hodnoty v bode pre popup. */
export function probe(g: UpperGrid, fr: UpperFrame, lat: number, lon: number) {
  return {
    t: sampleField(g, fr.t, lat, lon),
    gh: sampleField(g, fr.gh, lat, lon),
    msl: sampleField(g, fr.msl, lat, lon),
  };
}

/** GeoJSON → zoznam čiar [[lon, lat], …]. */
export function geoLines(geo: {
  features?: { geometry?: { type: string; coordinates: unknown } | null }[];
}) {
  const out: number[][][] = [];
  for (const f of geo.features ?? []) {
    const g = f.geometry;
    if (!g) continue;
    if (g.type === "LineString") out.push(g.coordinates as number[][]);
    else if (g.type === "MultiLineString" || g.type === "Polygon")
      out.push(...(g.coordinates as number[][][]));
    else if (g.type === "MultiPolygon") out.push(...(g.coordinates as number[][][][]).flat());
  }
  return out;
}
