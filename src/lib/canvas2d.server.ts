/**
 * Minimalistická implementácia Canvas 2D API pre edge runtime.
 *
 * Vďaka nej vieme na serveri spustiť presne ten istý kód, ktorý generuje
 * grafiky v prehliadači (report-image.ts, radar-image.ts, lightning-image.ts…),
 * takže automatické príspevky vyzerajú identicky ako ručné exporty.
 *
 * Podporované: cesty (moveTo/lineTo/arc/arcTo/rect/roundRect), výplň a obrys
 * s anti-aliasingom, clip, lineárne a radiálne prechody, tiene, obrázky,
 * text z TrueType fontu (Inter) a getImageData/putImageData.
 */
import { encode as encodePng } from "fast-png";
import { decodeImage, loadFont } from "./raster.server";
import type { Font } from "opentype.js";

type RGBA = [number, number, number, number];

/* ------------------------------- farby ---------------------------------- */

const NAMED: Record<string, string> = {
  white: "#ffffff",
  black: "#000000",
  transparent: "rgba(0,0,0,0)",
};

export function parseColor(input: string): RGBA {
  const s = (NAMED[input] ?? input).trim();
  if (s.startsWith("#")) {
    const hex = s.slice(1);
    const full =
      hex.length === 3 || hex.length === 4
        ? hex
            .split("")
            .map((c) => c + c)
            .join("")
        : hex;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
      full.length >= 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1,
    ];
  }
  const m = s.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    const p = m[1]!.split(",").map((v) => parseFloat(v));
    return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 1];
  }
  return [255, 255, 255, 1];
}

/* ------------------------------ prechody -------------------------------- */

type Stop = { offset: number; color: RGBA };

class Gradient {
  stops: Stop[] = [];
  constructor(
    readonly kind: "linear" | "radial",
    readonly coords: number[],
  ) {}
  addColorStop(offset: number, color: string) {
    this.stops.push({ offset, color: parseColor(color) });
    this.stops.sort((a, b) => a.offset - b.offset);
  }
  at(t: number): RGBA {
    if (!this.stops.length) return [0, 0, 0, 0];
    if (t <= this.stops[0]!.offset) return this.stops[0]!.color;
    const last = this.stops[this.stops.length - 1]!;
    if (t >= last.offset) return last.color;
    for (let i = 1; i < this.stops.length; i++) {
      const a = this.stops[i - 1]!;
      const b = this.stops[i]!;
      if (t <= b.offset) {
        const f = b.offset === a.offset ? 0 : (t - a.offset) / (b.offset - a.offset);
        return [
          a.color[0] + (b.color[0] - a.color[0]) * f,
          a.color[1] + (b.color[1] - a.color[1]) * f,
          a.color[2] + (b.color[2] - a.color[2]) * f,
          a.color[3] + (b.color[3] - a.color[3]) * f,
        ];
      }
    }
    return last.color;
  }
}

type Paint = { solid: RGBA } | { grad: Gradient };

/* -------------------------------- fonty --------------------------------- */

const fonts = new Map<400 | 700 | 900, Font>();

/** Načíta fonty do pamäte — musí sa zavolať pred vykresľovaním textu. */
export async function preloadCanvasFonts() {
  await Promise.all(
    ([400, 700, 900] as const).map(async (w) => {
      if (!fonts.has(w)) fonts.set(w, await loadFont(w));
    }),
  );
}

function fontFor(weight: number): Font | null {
  const w = weight >= 850 ? 900 : weight >= 600 ? 700 : 400;
  return fonts.get(w as 400 | 700 | 900) ?? null;
}

function parseFontString(font: string): { weight: number; size: number } {
  const weightMatch = font.match(/(^|\s)([1-9]00)(\s|$)/);
  const sizeMatch = font.match(/(\d+(?:\.\d+)?)px/);
  return {
    weight: weightMatch ? Number(weightMatch[2]) : /bold/i.test(font) ? 700 : 400,
    size: sizeMatch ? Number(sizeMatch[1]) : 16,
  };
}

/* ------------------------------ geometria ------------------------------- */

type Pt = [number, number];
type Poly = Pt[];

type State = {
  fill: string | Gradient;
  stroke: string | Gradient;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  globalAlpha: number;
  font: string;
  textAlign: "left" | "right" | "center" | "start" | "end";
  textBaseline: "alphabetic" | "middle" | "top" | "bottom" | "hanging" | "ideographic";
  letterSpacing: string;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  globalCompositeOperation: string;
  imageSmoothingEnabled: boolean;
  clip: Float32Array | null;
  a: number;
  d: number;
  e: number;
  f: number;
};

type Coverage = { x0: number; y0: number; w: number; h: number; cov: Float32Array };

function polysBBox(polys: Poly[]): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of polys)
    for (const [x, y] of p) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  return [minX, minY, maxX, maxY];
}

/** Scanline rasterizácia (nonzero) so 4 podriadkami a presným pokrytím v osi X. */
function rasterize(polys: Poly[], width: number, height: number): Coverage | null {
  const valid = polys.filter((p) => p.length >= 3);
  if (!valid.length) return null;
  const [minX, minY, maxX, maxY] = polysBBox(valid);
  const x0 = Math.max(0, Math.floor(minX));
  const y0 = Math.max(0, Math.floor(minY));
  const x1 = Math.min(width - 1, Math.ceil(maxX));
  const y1 = Math.min(height - 1, Math.ceil(maxY));
  if (x1 < x0 || y1 < y0) return null;
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const cov = new Float32Array(w * h);
  const SUB = 4;
  const weight = 1 / SUB;
  const xs: { x: number; dir: number }[] = [];

  for (let py = y0; py <= y1; py++) {
    for (let s = 0; s < SUB; s++) {
      const sy = py + (s + 0.5) / SUB;
      xs.length = 0;
      for (const poly of valid) {
        const n = poly.length;
        for (let i = 0; i < n; i++) {
          const a = poly[i]!;
          const b = poly[(i + 1) % n]!;
          const ay = a[1];
          const by = b[1];
          if (ay === by) continue;
          if (sy >= Math.min(ay, by) && sy < Math.max(ay, by)) {
            const t = (sy - ay) / (by - ay);
            xs.push({ x: a[0] + (b[0] - a[0]) * t, dir: by > ay ? 1 : -1 });
          }
        }
      }
      if (xs.length < 2) continue;
      xs.sort((p, q) => p.x - q.x);
      let wind = 0;
      for (let i = 0; i < xs.length - 1; i++) {
        wind += xs[i]!.dir;
        if (wind === 0) continue;
        const sxA = xs[i]!.x;
        const sxB = xs[i + 1]!.x;
        if (sxB <= x0 || sxA >= x1 + 1) continue;
        const from = Math.max(sxA, x0);
        const to = Math.min(sxB, x1 + 1);
        if (to <= from) continue;
        let px = Math.floor(from);
        while (px < to) {
          const pxEnd = Math.min(px + 1, to);
          const part = pxEnd - Math.max(px, from);
          const idx = (py - y0) * w + (px - x0);
          if (px >= x0 && px <= x1) cov[idx] = (cov[idx] ?? 0) + part * weight;
          px += 1;
        }
      }
    }
  }
  return { x0, y0, w, h, cov };
}

function blurCoverage(c: Coverage, radius: number, width: number, height: number): Coverage {
  const r = Math.max(1, Math.round(radius));
  const pad = r * 2;
  const x0 = Math.max(0, c.x0 - pad);
  const y0 = Math.max(0, c.y0 - pad);
  const x1 = Math.min(width - 1, c.x0 + c.w - 1 + pad);
  const y1 = Math.min(height - 1, c.y0 + c.h - 1 + pad);
  const w = Math.max(1, x1 - x0 + 1);
  const h = Math.max(1, y1 - y0 + 1);
  let buf = new Float32Array(w * h);
  for (let y = 0; y < c.h; y++) {
    const ty = c.y0 + y - y0;
    if (ty < 0 || ty >= h) continue;
    for (let x = 0; x < c.w; x++) {
      const tx = c.x0 + x - x0;
      if (tx < 0 || tx >= w) continue;
      buf[ty * w + tx] = c.cov[y * c.w + x] ?? 0;
    }
  }
  const tmp = new Float32Array(w * h);
  for (let pass = 0; pass < 2; pass++) {
    // horizontálne
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += buf[y * w + Math.min(w - 1, Math.max(0, x))] ?? 0;
      for (let x = 0; x < w; x++) {
        tmp[y * w + x] = sum / (2 * r + 1);
        const add = buf[y * w + Math.min(w - 1, x + r + 1)] ?? 0;
        const sub = buf[y * w + Math.max(0, x - r)] ?? 0;
        sum += add - sub;
      }
    }
    // vertikálne
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x] ?? 0;
      for (let y = 0; y < h; y++) {
        buf[y * w + x] = sum / (2 * r + 1);
        const add = tmp[Math.min(h - 1, y + r + 1) * w + x] ?? 0;
        const sub = tmp[Math.max(0, y - r) * w + x] ?? 0;
        sum += add - sub;
      }
    }
  }
  return { x0, y0, w, h, cov: buf };
}

/* ------------------------------- kontext -------------------------------- */

export class ServerCanvasContext2D {
  readonly canvas: ServerCanvas;
  data: Uint8ClampedArray;
  private stack: State[] = [];
  private s: State;
  private path: Poly[] = [];
  private current: Poly | null = null;

  constructor(canvas: ServerCanvas) {
    this.canvas = canvas;
    this.data = canvas.data;
    this.s = {
      fill: "#000000",
      stroke: "#000000",
      lineWidth: 1,
      lineCap: "butt",
      lineJoin: "miter",
      globalAlpha: 1,
      font: "10px sans-serif",
      textAlign: "left",
      textBaseline: "alphabetic",
      letterSpacing: "0px",
      shadowColor: "rgba(0,0,0,0)",
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      globalCompositeOperation: "source-over",
      imageSmoothingEnabled: true,
      clip: null,
      a: 1,
      d: 1,
      e: 0,
      f: 0,
    };
  }

  /* --- vlastnosti --- */
  get fillStyle() {
    return this.s.fill;
  }
  set fillStyle(v: string | Gradient) {
    this.s.fill = v;
  }
  get strokeStyle() {
    return this.s.stroke;
  }
  set strokeStyle(v: string | Gradient) {
    this.s.stroke = v;
  }
  get lineWidth() {
    return this.s.lineWidth;
  }
  set lineWidth(v: number) {
    this.s.lineWidth = v;
  }
  get lineCap() {
    return this.s.lineCap;
  }
  set lineCap(v: string) {
    this.s.lineCap = v;
  }
  get lineJoin() {
    return this.s.lineJoin;
  }
  set lineJoin(v: string) {
    this.s.lineJoin = v;
  }
  get globalAlpha() {
    return this.s.globalAlpha;
  }
  set globalAlpha(v: number) {
    this.s.globalAlpha = v;
  }
  get font() {
    return this.s.font;
  }
  set font(v: string) {
    this.s.font = v;
  }
  get textAlign() {
    return this.s.textAlign;
  }
  set textAlign(v: State["textAlign"]) {
    this.s.textAlign = v;
  }
  get textBaseline() {
    return this.s.textBaseline;
  }
  set textBaseline(v: State["textBaseline"]) {
    this.s.textBaseline = v;
  }
  get letterSpacing() {
    return this.s.letterSpacing;
  }
  set letterSpacing(v: string) {
    this.s.letterSpacing = v;
  }
  get shadowColor() {
    return this.s.shadowColor;
  }
  set shadowColor(v: string) {
    this.s.shadowColor = v;
  }
  get shadowBlur() {
    return this.s.shadowBlur;
  }
  set shadowBlur(v: number) {
    this.s.shadowBlur = v;
  }
  get shadowOffsetX() {
    return this.s.shadowOffsetX;
  }
  set shadowOffsetX(v: number) {
    this.s.shadowOffsetX = v;
  }
  get shadowOffsetY() {
    return this.s.shadowOffsetY;
  }
  set shadowOffsetY(v: number) {
    this.s.shadowOffsetY = v;
  }
  get globalCompositeOperation() {
    return this.s.globalCompositeOperation;
  }
  set globalCompositeOperation(v: string) {
    this.s.globalCompositeOperation = v;
  }
  get imageSmoothingEnabled() {
    return this.s.imageSmoothingEnabled;
  }
  set imageSmoothingEnabled(v: boolean) {
    this.s.imageSmoothingEnabled = v;
  }

  /* --- stav a transformácia --- */
  save() {
    this.stack.push({ ...this.s });
  }
  restore() {
    const prev = this.stack.pop();
    if (prev) this.s = prev;
  }
  scale(x: number, y: number) {
    this.s.a *= x;
    this.s.d *= y;
  }
  translate(x: number, y: number) {
    this.s.e += x * this.s.a;
    this.s.f += y * this.s.d;
  }
  setTransform(a: number, _b: number, _c: number, d: number, e: number, f: number) {
    this.s.a = a;
    this.s.d = d;
    this.s.e = e;
    this.s.f = f;
  }

  private tx(x: number) {
    return this.s.a * x + this.s.e;
  }
  private ty(y: number) {
    return this.s.d * y + this.s.f;
  }

  /* --- cesty --- */
  beginPath() {
    this.path = [];
    this.current = null;
  }
  moveTo(x: number, y: number) {
    this.current = [[this.tx(x), this.ty(y)]];
    this.path.push(this.current);
  }
  lineTo(x: number, y: number) {
    if (!this.current) return this.moveTo(x, y);
    this.current.push([this.tx(x), this.ty(y)]);
  }
  closePath() {
    if (this.current && this.current.length) {
      const first = this.current[0]!;
      this.current.push([first[0], first[1]]);
      this.current = null;
    }
  }
  rect(x: number, y: number, w: number, h: number) {
    this.moveTo(x, y);
    this.lineTo(x + w, y);
    this.lineTo(x + w, y + h);
    this.lineTo(x, y + h);
    this.closePath();
  }
  roundRect(x: number, y: number, w: number, h: number, r: number | number[]) {
    const rad = Math.min(typeof r === "number" ? r : (r[0] ?? 0), w / 2, h / 2);
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
  }
  arc(cx: number, cy: number, r: number, start: number, end: number, ccw = false) {
    const dev = r * Math.abs(this.s.a);
    const steps = Math.max(8, Math.min(180, Math.ceil(dev * 1.2)));
    let a0 = start;
    let a1 = end;
    if (!ccw && a1 < a0) a1 += Math.PI * 2;
    if (ccw && a1 > a0) a1 -= Math.PI * 2;
    for (let i = 0; i <= steps; i++) {
      const t = a0 + ((a1 - a0) * i) / steps;
      const px = cx + Math.cos(t) * r;
      const py = cy + Math.sin(t) * r;
      if (i === 0 && !this.current) this.moveTo(px, py);
      else this.lineTo(px, py);
    }
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number) {
    if (!this.current) return this.moveTo(x1, y1);
    const last = this.current[this.current.length - 1]!;
    const x0 = (last[0] - this.s.e) / this.s.a;
    const y0 = (last[1] - this.s.f) / this.s.d;
    const a1 = Math.atan2(y0 - y1, x0 - x1);
    const a2 = Math.atan2(y2 - y1, x2 - x1);
    let diff = a2 - a1;
    while (diff <= -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    const half = Math.abs(diff) / 2;
    if (r <= 0 || half < 1e-4 || Math.abs(Math.PI - Math.abs(diff)) < 1e-4) {
      this.lineTo(x1, y1);
      return;
    }
    const dist = r / Math.tan(half);
    const t1x = x1 + Math.cos(a1) * dist;
    const t1y = y1 + Math.sin(a1) * dist;
    const t2x = x1 + Math.cos(a2) * dist;
    const t2y = y1 + Math.sin(a2) * dist;
    this.lineTo(t1x, t1y);
    // oblúk medzi dotykovými bodmi
    const bis = a1 + diff / 2;
    const cdist = r / Math.sin(half);
    const cx = x1 + Math.cos(bis) * cdist;
    const cy = y1 + Math.sin(bis) * cdist;
    const s0 = Math.atan2(t1y - cy, t1x - cx);
    const s1 = Math.atan2(t2y - cy, t2x - cx);
    let d = s1 - s0;
    while (d <= -Math.PI) d += Math.PI * 2;
    while (d > Math.PI) d -= Math.PI * 2;
    const steps = Math.max(4, Math.ceil((Math.abs(d) * r * Math.abs(this.s.a)) / 2));
    for (let i = 1; i <= steps; i++) {
      const t = s0 + (d * i) / steps;
      this.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r);
    }
  }

  /* --- kreslenie --- */
  private paintOf(style: string | Gradient): Paint {
    return typeof style === "string" ? { solid: parseColor(style) } : { grad: style };
  }

  private colorAt(paint: Paint, x: number, y: number): RGBA {
    if ("solid" in paint) return paint.solid;
    const g = paint.grad;
    // súradnice prechodu sú v používateľskom priestore
    const ux = (x - this.s.e) / this.s.a;
    const uy = (y - this.s.f) / this.s.d;
    if (g.kind === "linear") {
      const [x0, y0, x1, y1] = g.coords as [number, number, number, number];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len2 = dx * dx + dy * dy || 1;
      const t = ((ux - x0) * dx + (uy - y0) * dy) / len2;
      return g.at(Math.max(0, Math.min(1, t)));
    }
    const [x0, y0, r0, x1, y1, r1] = g.coords as [number, number, number, number, number, number];
    const d = Math.hypot(ux - x1, uy - y1);
    const t = r1 === r0 ? 0 : (d - r0) / (r1 - r0);
    void x0;
    void y0;
    return g.at(Math.max(0, Math.min(1, t)));
  }

  private composite(cov: Coverage, paint: Paint, alphaMul: number) {
    const { width, height } = this.canvas;
    const clip = this.s.clip;
    const data = this.data;
    for (let y = 0; y < cov.h; y++) {
      const py = cov.y0 + y;
      if (py < 0 || py >= height) continue;
      for (let x = 0; x < cov.w; x++) {
        const px = cov.x0 + x;
        if (px < 0 || px >= width) continue;
        let a = Math.min(1, cov.cov[y * cov.w + x] ?? 0);
        if (a <= 0.002) continue;
        if (clip) {
          const c = clip[py * width + px] ?? 0;
          if (c <= 0.002) continue;
          a *= c;
        }
        const col = this.colorAt(paint, px + 0.5, py + 0.5);
        const sa = a * col[3] * alphaMul;
        if (sa <= 0.002) continue;
        const i = (py * width + px) * 4;
        const da = (data[i + 3] ?? 0) / 255;
        const outA = sa + da * (1 - sa);
        if (outA <= 0) continue;
        data[i] = (col[0] * sa + (data[i] ?? 0) * da * (1 - sa)) / outA;
        data[i + 1] = (col[1] * sa + (data[i + 1] ?? 0) * da * (1 - sa)) / outA;
        data[i + 2] = (col[2] * sa + (data[i + 2] ?? 0) * da * (1 - sa)) / outA;
        data[i + 3] = outA * 255;
      }
    }
  }

  private drawShadow(polys: Poly[]) {
    const col = parseColor(this.s.shadowColor);
    if (col[3] <= 0 || (this.s.shadowBlur <= 0 && !this.s.shadowOffsetX && !this.s.shadowOffsetY))
      return;
    const dx = this.s.shadowOffsetX * this.s.a;
    const dy = this.s.shadowOffsetY * this.s.d;
    const moved = polys.map((p) => p.map(([x, y]) => [x + dx, y + dy] as Pt));
    const base = rasterize(moved, this.canvas.width, this.canvas.height);
    if (!base) return;
    const blurred =
      this.s.shadowBlur > 0
        ? blurCoverage(base, (this.s.shadowBlur * this.s.a) / 2, this.canvas.width, this.canvas.height)
        : base;
    this.composite(blurred, { solid: col }, this.s.globalAlpha);
  }

  private fillPolys(polys: Poly[], paint: Paint, withShadow = true) {
    if (withShadow) this.drawShadow(polys);
    const cov = rasterize(polys, this.canvas.width, this.canvas.height);
    if (!cov) return;
    this.composite(cov, paint, this.s.globalAlpha);
  }

  fill() {
    this.fillPolys(this.path, this.paintOf(this.s.fill));
  }

  stroke() {
    const polys = this.strokePolys();
    if (!polys.length) return;
    this.drawShadow(polys);
    // obrysové časti sa skladajú cez maximum, aby sa neprekrývali dierami
    const cov = this.maxCoverage(polys);
    if (cov) this.composite(cov, this.paintOf(this.s.stroke), this.s.globalAlpha);
  }

  private maxCoverage(parts: Poly[]): Coverage | null {
    const covs = parts
      .map((p) => rasterize([p], this.canvas.width, this.canvas.height))
      .filter((c): c is Coverage => !!c);
    if (!covs.length) return null;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const c of covs) {
      x0 = Math.min(x0, c.x0);
      y0 = Math.min(y0, c.y0);
      x1 = Math.max(x1, c.x0 + c.w - 1);
      y1 = Math.max(y1, c.y0 + c.h - 1);
    }
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const cov = new Float32Array(w * h);
    for (const c of covs) {
      for (let y = 0; y < c.h; y++) {
        for (let x = 0; x < c.w; x++) {
          const v = c.cov[y * c.w + x] ?? 0;
          if (v <= 0) continue;
          const i = (c.y0 + y - y0) * w + (c.x0 + x - x0);
          if (v > (cov[i] ?? 0)) cov[i] = v;
        }
      }
    }
    return { x0, y0, w, h, cov };
  }

  /** Prevedie aktuálnu cestu na polygóny obrysu (device súradnice). */
  private strokePolys(): Poly[] {
    const lw = Math.max(0.35, this.s.lineWidth * Math.abs(this.s.a));
    const half = lw / 2;
    const round = this.s.lineCap === "round" || this.s.lineJoin === "round";
    const out: Poly[] = [];
    const disc = (cx: number, cy: number) => {
      const steps = Math.max(6, Math.min(24, Math.ceil(half * 2)));
      const p: Poly = [];
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        p.push([cx + Math.cos(t) * half, cy + Math.sin(t) * half]);
      }
      return p;
    };
    for (const sub of this.path) {
      if (sub.length < 2) {
        if (sub.length === 1 && round) out.push(disc(sub[0]![0], sub[0]![1]));
        continue;
      }
      for (let i = 0; i < sub.length - 1; i++) {
        const [ax, ay] = sub[i]!;
        const [bx, by] = sub[i + 1]!;
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy);
        if (len < 1e-6) continue;
        const nx = (-dy / len) * half;
        const ny = (dx / len) * half;
        out.push([
          [ax + nx, ay + ny],
          [bx + nx, by + ny],
          [bx - nx, by - ny],
          [ax - nx, ay - ny],
        ]);
        if (i > 0 || round) out.push(disc(ax, ay));
      }
      const lastPt = sub[sub.length - 1]!;
      if (round) out.push(disc(lastPt[0], lastPt[1]));
      else if (sub.length > 2) out.push(disc(lastPt[0], lastPt[1]));
    }
    return out;
  }

  clip() {
    const cov = rasterize(this.path, this.canvas.width, this.canvas.height);
    const { width, height } = this.canvas;
    const next = new Float32Array(width * height);
    if (cov) {
      for (let y = 0; y < cov.h; y++) {
        const py = cov.y0 + y;
        if (py < 0 || py >= height) continue;
        for (let x = 0; x < cov.w; x++) {
          const px = cov.x0 + x;
          if (px < 0 || px >= width) continue;
          const v = Math.min(1, cov.cov[y * cov.w + x] ?? 0);
          const prev = this.s.clip ? (this.s.clip[py * width + px] ?? 0) : 1;
          next[py * width + px] = v * prev;
        }
      }
    }
    this.s.clip = next;
  }

  fillRect(x: number, y: number, w: number, h: number) {
    const poly: Poly = [
      [this.tx(x), this.ty(y)],
      [this.tx(x + w), this.ty(y)],
      [this.tx(x + w), this.ty(y + h)],
      [this.tx(x), this.ty(y + h)],
    ];
    this.fillPolys([poly], this.paintOf(this.s.fill), false);
  }

  strokeRect(x: number, y: number, w: number, h: number) {
    this.beginPath();
    this.rect(x, y, w, h);
    this.stroke();
  }



  clearRect(x: number, y: number, w: number, h: number) {
    const x0 = Math.max(0, Math.floor(this.tx(x)));
    const y0 = Math.max(0, Math.floor(this.ty(y)));
    const x1 = Math.min(this.canvas.width, Math.ceil(this.tx(x + w)));
    const y1 = Math.min(this.canvas.height, Math.ceil(this.ty(y + h)));
    for (let py = y0; py < y1; py++)
      for (let px = x0; px < x1; px++) {
        const i = (py * this.canvas.width + px) * 4;
        this.data[i] = 0;
        this.data[i + 1] = 0;
        this.data[i + 2] = 0;
        this.data[i + 3] = 0;
      }
  }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
    return new Gradient("linear", [x0, y0, x1, y1]);
  }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
    return new Gradient("radial", [x0, y0, r0, x1, y1, r1]);
  }

  /* --- text --- */
  private spacing(): number {
    const m = this.s.letterSpacing.match(/(-?\d+(?:\.\d+)?)/);
    return m ? Number(m[1]) : 0;
  }

  measureText(text: string): { width: number } {
    const { weight, size } = parseFontString(this.s.font);
    const font = fontFor(weight);
    if (!font) return { width: text.length * size * 0.5 };
    const scale = size / font.unitsPerEm;
    let w = 0;
    for (const ch of Array.from(text)) w += (font.charToGlyph(ch).advanceWidth ?? 0) * scale;
    return { width: w + this.spacing() * Math.max(0, Array.from(text).length - 1) };
  }

  fillText(text: string, x: number, y: number) {
    const { weight, size } = parseFontString(this.s.font);
    const font = fontFor(weight);
    if (!font || !text) return;
    const scale = size / font.unitsPerEm;
    const width = this.measureText(text).width;
    const align = this.s.textAlign;
    let cursor = align === "right" || align === "end" ? x - width : align === "center" ? x - width / 2 : x;
    let baseY = y;
    const asc = (font.ascender ?? font.unitsPerEm * 0.8) * scale;
    const desc = (font.descender ?? -font.unitsPerEm * 0.2) * scale;
    if (this.s.textBaseline === "middle") baseY = y + (asc + desc) / 2;
    else if (this.s.textBaseline === "top" || this.s.textBaseline === "hanging") baseY = y + asc;
    else if (this.s.textBaseline === "bottom") baseY = y + desc;

    const paint = this.paintOf(this.s.fill);
    const gap = this.spacing();
    const polys: Poly[] = [];
    for (const ch of Array.from(text)) {
      const glyph = font.charToGlyph(ch);
      const path = glyph.getPath(cursor, baseY, size);
      for (const poly of commandsToPolys(path.commands as PathCommand[]))
        polys.push(poly.map(([px, py]) => [this.tx(px), this.ty(py)] as Pt));
      cursor += (glyph.advanceWidth ?? 0) * scale + gap;
    }
    if (polys.length) this.fillPolys(polys, paint);
  }

  strokeText(text: string, x: number, y: number) {
    this.fillText(text, x, y);
  }

  /* --- obrázky --- */
  drawImage(img: ServerImageLike, ...args: number[]) {
    const bmp = img instanceof ServerCanvas ? img.toBitmap() : (img as ServerImage).bitmap;
    if (!bmp) return;
    let sx = 0;
    let sy = 0;
    let sw = bmp.width;
    let sh = bmp.height;
    let dx = 0;
    let dy = 0;
    let dw = bmp.width;
    let dh = bmp.height;
    if (args.length === 2) {
      [dx, dy] = args as [number, number];
    } else if (args.length === 4) {
      [dx, dy, dw, dh] = args as [number, number, number, number];
    } else if (args.length === 8) {
      [sx, sy, sw, sh, dx, dy, dw, dh] = args as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
    }
    const X0 = this.tx(dx);
    const Y0 = this.ty(dy);
    const X1 = this.tx(dx + dw);
    const Y1 = this.ty(dy + dh);
    const px0 = Math.max(0, Math.floor(Math.min(X0, X1)));
    const py0 = Math.max(0, Math.floor(Math.min(Y0, Y1)));
    const px1 = Math.min(this.canvas.width - 1, Math.ceil(Math.max(X0, X1)));
    const py1 = Math.min(this.canvas.height - 1, Math.ceil(Math.max(Y0, Y1)));
    const clip = this.s.clip;
    const alpha = this.s.globalAlpha;
    const W = this.canvas.width;
    for (let py = py0; py <= py1; py++) {
      const fy = (py + 0.5 - Y0) / (Y1 - Y0);
      if (fy < 0 || fy >= 1) continue;
      for (let px = px0; px <= px1; px++) {
        const fx = (px + 0.5 - X0) / (X1 - X0);
        if (fx < 0 || fx >= 1) continue;
        let a = alpha;
        if (clip) {
          const c = clip[py * W + px] ?? 0;
          if (c <= 0.002) continue;
          a *= c;
        }
        const srcX = Math.min(bmp.width - 1, Math.max(0, Math.floor(sx + fx * sw)));
        const srcY = Math.min(bmp.height - 1, Math.max(0, Math.floor(sy + fy * sh)));
        const si = (srcY * bmp.width + srcX) * 4;
        const sa = ((bmp.data[si + 3] ?? 255) / 255) * a;
        if (sa <= 0.002) continue;
        const i = (py * W + px) * 4;
        const da = (this.data[i + 3] ?? 0) / 255;
        const outA = sa + da * (1 - sa);
        this.data[i] = ((bmp.data[si] ?? 0) * sa + (this.data[i] ?? 0) * da * (1 - sa)) / outA;
        this.data[i + 1] =
          ((bmp.data[si + 1] ?? 0) * sa + (this.data[i + 1] ?? 0) * da * (1 - sa)) / outA;
        this.data[i + 2] =
          ((bmp.data[si + 2] ?? 0) * sa + (this.data[i + 2] ?? 0) * da * (1 - sa)) / outA;
        this.data[i + 3] = outA * 255;
      }
    }
  }

  getImageData(x: number, y: number, w: number, h: number) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const sxp = x + px;
        const syp = y + py;
        if (sxp < 0 || syp < 0 || sxp >= this.canvas.width || syp >= this.canvas.height) continue;
        const si = (syp * this.canvas.width + sxp) * 4;
        const di = (py * w + px) * 4;
        out[di] = this.data[si] ?? 0;
        out[di + 1] = this.data[si + 1] ?? 0;
        out[di + 2] = this.data[si + 2] ?? 0;
        out[di + 3] = this.data[si + 3] ?? 0;
      }
    }
    return { data: out, width: w, height: h };
  }

  putImageData(img: { data: Uint8ClampedArray; width: number; height: number }, x: number, y: number) {
    for (let py = 0; py < img.height; py++) {
      for (let px = 0; px < img.width; px++) {
        const dxp = x + px;
        const dyp = y + py;
        if (dxp < 0 || dyp < 0 || dxp >= this.canvas.width || dyp >= this.canvas.height) continue;
        const si = (py * img.width + px) * 4;
        const di = (dyp * this.canvas.width + dxp) * 4;
        this.data[di] = img.data[si] ?? 0;
        this.data[di + 1] = img.data[si + 1] ?? 0;
        this.data[di + 2] = img.data[si + 2] ?? 0;
        this.data[di + 3] = img.data[si + 3] ?? 0;
      }
    }
  }
}

type PathCommand = {
  type: string;
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
};

function commandsToPolys(commands: PathCommand[]): Poly[] {
  const polys: Poly[] = [];
  let current: Poly = [];
  let cx = 0;
  let cy = 0;
  const push = (x: number, y: number) => {
    current.push([x, y]);
    cx = x;
    cy = y;
  };
  for (const cmd of commands) {
    if (cmd.type === "M") {
      if (current.length > 2) polys.push(current);
      current = [];
      push(cmd.x!, cmd.y!);
    } else if (cmd.type === "L") {
      push(cmd.x!, cmd.y!);
    } else if (cmd.type === "Q") {
      const sx = cx;
      const sy = cy;
      for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        const mt = 1 - t;
        push(
          mt * mt * sx + 2 * mt * t * cmd.x1! + t * t * cmd.x!,
          mt * mt * sy + 2 * mt * t * cmd.y1! + t * t * cmd.y!,
        );
      }
    } else if (cmd.type === "C") {
      const sx = cx;
      const sy = cy;
      for (let i = 1; i <= 10; i++) {
        const t = i / 10;
        const mt = 1 - t;
        push(
          mt * mt * mt * sx + 3 * mt * mt * t * cmd.x1! + 3 * mt * t * t * cmd.x2! + t * t * t * cmd.x!,
          mt * mt * mt * sy + 3 * mt * mt * t * cmd.y1! + 3 * mt * t * t * cmd.y2! + t * t * t * cmd.y!,
        );
      }
    } else if (cmd.type === "Z") {
      if (current.length > 2) polys.push(current);
      current = [];
    }
  }
  if (current.length > 2) polys.push(current);
  return polys;
}

/* -------------------------------- canvas -------------------------------- */

export type Bitmap = { width: number; height: number; data: Uint8Array | Uint8ClampedArray };

export class ServerCanvas {
  width = 300;
  height = 150;
  data: Uint8ClampedArray = new Uint8ClampedArray(300 * 150 * 4);
  private ctx: ServerCanvasContext2D | null = null;

  getContext(kind: string) {
    if (kind !== "2d") return null;
    this.ensure();
    this.ctx ??= new ServerCanvasContext2D(this);
    this.ctx.data = this.data;
    return this.ctx;
  }

  private lastSize = 300 * 150 * 4;
  private ensure() {
    const need = this.width * this.height * 4;
    if (need !== this.lastSize || this.data.length !== need) {
      this.data = new Uint8ClampedArray(need);
      this.lastSize = need;
      if (this.ctx) this.ctx.data = this.data;
    }
  }

  toBitmap(): Bitmap {
    this.ensure();
    return { width: this.width, height: this.height, data: this.data };
  }

  toPng(): Uint8Array {
    this.ensure();
    return encodePng({
      width: this.width,
      height: this.height,
      data: new Uint8Array(this.data.buffer, this.data.byteOffset, this.data.length),
      channels: 4,
      depth: 8,
    });
  }

  toBlob(cb: (b: Blob | null) => void, type = "image/png") {
    cb(new Blob([this.toPng() as unknown as BlobPart], { type }));
  }

  toDataURL(): string {
    const bytes = this.toPng();
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
    return `data:image/png;base64,${btoa(bin)}`;
  }
}

/* -------------------------------- obrázky ------------------------------- */

export class ServerImage {
  bitmap: Bitmap | null = null;
  crossOrigin: string | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private _src = "";

  get width() {
    return this.bitmap?.width ?? 0;
  }
  get height() {
    return this.bitmap?.height ?? 0;
  }
  get naturalWidth() {
    return this.width;
  }
  get naturalHeight() {
    return this.height;
  }

  get src() {
    return this._src;
  }
  set src(url: string) {
    this._src = url;
    void (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const bmp = decodeImage(new Uint8Array(await res.arrayBuffer()));
        if (!bmp) throw new Error("decode");
        this.bitmap = bmp;
        this.onload?.();
      } catch {
        this.onerror?.();
      }
    })();
  }
}

export type ServerImageLike = ServerImage | ServerCanvas;

/** Izolované prostredie pre serverový export bez zásahu do globálneho DOM/fetch. */
export async function createServerCanvasEnvironment(origin: string) {
  await preloadCanvasFonts();
  const base = origin.replace(/\/$/, "");
  const resolve = (input: string) => (input.startsWith("/") ? base + input : input);
  return {
    createCanvas: () => new ServerCanvas() as unknown as HTMLCanvasElement,
    loadImage: (src: string) =>
      new Promise<HTMLImageElement | null>((resolveImage) => {
        const image = new ServerImage();
        image.onload = () => resolveImage(image as unknown as HTMLImageElement);
        image.onerror = () => resolveImage(null);
        image.src = resolve(src);
      }),
    fetch: (input: string) => fetch(resolve(input)),
    exportScale: 1,
    skipDataUrl: true,
  };
}

/* ------------------------- inštalácia DOM shimov ------------------------ */

let installed = false;
let originalFetch: typeof fetch | null = null;

/**
 * Sprístupní `document.createElement("canvas")`, `Image` a relatívne URL vo
 * `fetch`, aby sa dal na serveri spustiť kód písaný pre prehliadač.
 *
 * DÔLEŽITÉ: shim sa musí po dokončení kreslenia odstrániť
 * (`uninstallCanvasEnv`), inak by SSR považoval server za prehliadač
 * (globálny `document`) a stránky by padali / zle hydratovali.
 */
export async function installCanvasEnv(origin: string) {
  const g = globalThis as unknown as Record<string, unknown>;
  // Facebook potrebuje výsledných 1200 × 1200 px. Ručný export používa 2×
  // canvas pre ostrejší lokálny náhľad, čo je v serverless úlohe zbytočne
  // náročné. Kresliaci kód a rozloženie zostávajú totožné.
  g["__SWS_SOCIAL_EXPORT_SCALE__"] = 1;
  // Klient potrebuje data URL pre náhľad, automatizácia odosiela Blob. Bez
  // tohto príznaku by sa každý veľký PNG súbor komprimoval dvakrát.
  g["__SWS_SKIP_EXPORT_DATA_URL__"] = true;
  await preloadCanvasFonts();
  if (!installed) {
    installed = true;
    g["Image"] = ServerImage;
    if (typeof g["self"] === "undefined") g["self"] = globalThis;
    g["document"] = {
      createElement: (tag: string) => (tag === "canvas" ? new ServerCanvas() : {}),
    };
    const base = origin.replace(/\/$/, "");
    const original = globalThis.fetch.bind(globalThis);
    originalFetch = original;
    g["fetch"] = ((input: RequestInfo | URL, init?: RequestInit) => {
      if (typeof input === "string" && input.startsWith("/")) return original(base + input, init);
      return original(input as RequestInfo, init);
    }) as typeof fetch;
  }
}

/** Odstráni DOM shimy, aby SSR opäť bežalo v čistom serverovom prostredí. */
export function uninstallCanvasEnv() {
  if (!installed) return;
  installed = false;
  const g = globalThis as unknown as Record<string, unknown>;
  delete g["document"];
  delete g["Image"];
  if (originalFetch) {
    g["fetch"] = originalFetch;
    originalFetch = null;
  }
}

