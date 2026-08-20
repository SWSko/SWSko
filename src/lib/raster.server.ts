/**
 * Jednoduché vykresľovanie do rastra (RGBA) bez WASM — funguje aj v edge
 * runtime, kde sa nedá spoľahnúť na rasterizáciu SVG.
 *
 * Obsahuje len to, čo potrebujeme pre brandované grafiky na sociálne siete:
 * obdĺžniky (aj so zaoblením), lineárne/radiálne prechody, vloženie obrázka
 * a text vykreslený z TrueType fontu (opentype.js).
 */
import { decode as decodePng, encode as encodePng } from "fast-png";
import jpeg from "jpeg-js";
import * as opentypeNs from "opentype.js";
import type { Font } from "opentype.js";

// opentype.js sa v dev (CJS) a v produkčnom builde (ESM) rieši rôzne — podporíme oba tvary.
const opentypeMod = ((opentypeNs as unknown as { default?: unknown }).default ??
  opentypeNs) as { parse: (b: ArrayBuffer) => Font };
const parseFont = opentypeMod.parse ?? (opentypeNs as unknown as { parse: (b: ArrayBuffer) => Font }).parse;




export type RGBA = [number, number, number, number];

export type Bitmap = { width: number; height: number; data: Uint8Array };

/** Prevedie farbu (#rgb, #rrggbb, rgba(...)) na RGBA. */
export function color(input: string, alphaMul = 1): RGBA {
  const s = input.trim();
  if (s.startsWith("#")) {
    const hex = s.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((c) => c + c)
            .join("")
        : hex;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
      alphaMul,
    ];
  }
  const m = s.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    const parts = m[1]!.split(",").map((p) => parseFloat(p));
    return [
      parts[0] ?? 0,
      parts[1] ?? 0,
      parts[2] ?? 0,
      (parts[3] ?? 1) * alphaMul,
    ];
  }
  return [255, 255, 255, alphaMul];
}

type Edge = { x0: number; y0: number; x1: number; y1: number };

export class Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  blend(x: number, y: number, c: RGBA) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const a = c[3];
    if (a <= 0) return;
    const o = (y * this.width + x) * 4;
    const inv = 1 - a;
    this.data[o] = Math.round(this.data[o]! * inv + c[0] * a);
    this.data[o + 1] = Math.round(this.data[o + 1]! * inv + c[1] * a);
    this.data[o + 2] = Math.round(this.data[o + 2]! * inv + c[2] * a);
    this.data[o + 3] = 255;
  }

  fillAll(c: RGBA) {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) this.blend(x, y, c);
    }
  }

  /** Zvislý lineárny prechod (stops: 0..1). */
  linearGradientY(
    x: number,
    y: number,
    w: number,
    h: number,
    stops: { at: number; color: RGBA }[],
  ) {
    const sorted = [...stops].sort((a, b) => a.at - b.at);
    for (let py = y; py < y + h; py++) {
      const t = h <= 1 ? 0 : (py - y) / (h - 1);
      let a = sorted[0]!;
      let b = sorted[sorted.length - 1]!;
      for (let i = 0; i < sorted.length - 1; i++) {
        if (t >= sorted[i]!.at && t <= sorted[i + 1]!.at) {
          a = sorted[i]!;
          b = sorted[i + 1]!;
          break;
        }
      }
      const span = b.at - a.at || 1;
      const k = Math.min(1, Math.max(0, (t - a.at) / span));
      const c: RGBA = [
        a.color[0] + (b.color[0] - a.color[0]) * k,
        a.color[1] + (b.color[1] - a.color[1]) * k,
        a.color[2] + (b.color[2] - a.color[2]) * k,
        a.color[3] + (b.color[3] - a.color[3]) * k,
      ];
      for (let px = x; px < x + w; px++) this.blend(px, py, c);
    }
  }

  /** Vinětácia — tmavne od stredu k okrajom. */
  vignette(inner: number, outer: number, strength: number) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const max = Math.hypot(cx, cy);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const d = Math.hypot(x - cx, y - cy) / max;
        if (d <= inner) continue;
        const t = Math.min(1, (d - inner) / Math.max(0.0001, outer - inner));
        this.blend(x, y, [0, 0, 0, t * strength]);
      }
    }
  }

  /** Pokrytie pixelu zaobleným obdĺžnikom (0..1) — jemné okraje. */
  private roundedCoverage(
    px: number,
    py: number,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): number {
    let hits = 0;
    for (let sy = 0; sy < 2; sy++) {
      for (let sx = 0; sx < 2; sx++) {
        const cx = px + 0.25 + sx * 0.5;
        const cy = py + 0.25 + sy * 0.5;
        if (cx < x || cy < y || cx > x + w || cy > y + h) continue;
        const dx = Math.min(cx - (x + r), 0) || Math.max(cx - (x + w - r), 0);
        const dy = Math.min(cy - (y + r), 0) || Math.max(cy - (y + h - r), 0);
        if (dx !== 0 && dy !== 0 && Math.hypot(dx, dy) > r) continue;
        hits++;
      }
    }
    return hits / 4;
  }

  fillRect(x: number, y: number, w: number, h: number, c: RGBA, radius = 0) {
    const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
    for (let py = Math.floor(y); py < Math.ceil(y + h); py++) {
      for (let px = Math.floor(x); px < Math.ceil(x + w); px++) {
        const cov = r > 0 ? this.roundedCoverage(px, py, x, y, w, h, r) : 1;
        if (cov > 0) this.blend(px, py, [c[0], c[1], c[2], c[3] * cov]);
      }
    }
  }

  strokeRect(
    x: number,
    y: number,
    w: number,
    h: number,
    c: RGBA,
    radius = 0,
    lineWidth = 1,
  ) {
    const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
    for (let py = Math.floor(y) - 1; py < Math.ceil(y + h) + 1; py++) {
      for (let px = Math.floor(x) - 1; px < Math.ceil(x + w) + 1; px++) {
        const outer = this.roundedCoverage(px, py, x, y, w, h, r);
        const inner = this.roundedCoverage(
          px,
          py,
          x + lineWidth,
          y + lineWidth,
          w - 2 * lineWidth,
          h - 2 * lineWidth,
          Math.max(0, r - lineWidth),
        );
        const cov = Math.max(0, outer - inner);
        if (cov > 0) this.blend(px, py, [c[0], c[1], c[2], c[3] * cov]);
      }
    }
  }

  fillCircle(cx: number, cy: number, r: number, c: RGBA) {
    for (let py = Math.floor(cy - r) - 1; py <= Math.ceil(cy + r) + 1; py++) {
      for (let px = Math.floor(cx - r) - 1; px <= Math.ceil(cx + r) + 1; px++) {
        let hits = 0;
        for (let sy = 0; sy < 2; sy++) {
          for (let sx = 0; sx < 2; sx++) {
            const x = px + 0.25 + sx * 0.5;
            const y = py + 0.25 + sy * 0.5;
            if (Math.hypot(x - cx, y - cy) <= r) hits++;
          }
        }
        if (hits) this.blend(px, py, [c[0], c[1], c[2], c[3] * (hits / 4)]);
      }
    }
  }

  /** Vloží obrázok (cover) do obdĺžnika, voliteľne so zaoblením. */
  drawImage(
    img: Bitmap,
    x: number,
    y: number,
    w: number,
    h: number,
    opts: { radius?: number; opacity?: number } = {},
  ) {
    const radius = opts.radius ?? 0;
    const opacity = opts.opacity ?? 1;
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale;
    const sh = h / scale;
    const sx0 = (img.width - sw) / 2;
    const sy0 = (img.height - sh) / 2;
    for (let py = Math.floor(y); py < Math.ceil(y + h); py++) {
      for (let px = Math.floor(x); px < Math.ceil(x + w); px++) {
        const cov =
          radius > 0 ? this.roundedCoverage(px, py, x, y, w, h, radius) : 1;
        if (cov <= 0) continue;
        const u = Math.min(
          img.width - 1,
          Math.max(0, Math.round(sx0 + ((px + 0.5 - x) / w) * sw)),
        );
        const v = Math.min(
          img.height - 1,
          Math.max(0, Math.round(sy0 + ((py + 0.5 - y) / h) * sh)),
        );
        const o = (v * img.width + u) * 4;
        const a = (img.data[o + 3]! / 255) * opacity * cov;
        this.blend(px, py, [img.data[o]!, img.data[o + 1]!, img.data[o + 2]!, a]);
      }
    }
  }

  /** Vyplní zoznam uzavretých polygónov (nonzero) s vyhladením. */
  fillPolygons(polys: [number, number][][], c: RGBA) {
    const edges: Edge[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const poly of polys) {
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i]!;
        const q = poly[(i + 1) % poly.length]!;
        if (p[1] !== q[1]) edges.push({ x0: p[0], y0: p[1], x1: q[0], y1: q[1] });
        minX = Math.min(minX, p[0]);
        maxX = Math.max(maxX, p[0]);
        minY = Math.min(minY, p[1]);
        maxY = Math.max(maxY, p[1]);
      }
    }
    if (!edges.length) return;
    const x0 = Math.max(0, Math.floor(minX) - 1);
    const x1 = Math.min(this.width - 1, Math.ceil(maxX) + 1);
    const y0 = Math.max(0, Math.floor(minY) - 1);
    const y1 = Math.min(this.height - 1, Math.ceil(maxY) + 1);
    const SS = 4; // podvzorkovanie 4×4
    const cov = new Float32Array((x1 - x0 + 1) * (y1 - y0 + 1));
    const xs: { x: number; w: number }[] = [];
    for (let py = y0; py <= y1; py++) {
      for (let s = 0; s < SS; s++) {
        const sy = py + (s + 0.5) / SS;
        xs.length = 0;
        for (const e of edges) {
          const yMin = Math.min(e.y0, e.y1);
          const yMax = Math.max(e.y0, e.y1);
          if (sy < yMin || sy >= yMax) continue;
          const t = (sy - e.y0) / (e.y1 - e.y0);
          xs.push({ x: e.x0 + t * (e.x1 - e.x0), w: e.y1 > e.y0 ? 1 : -1 });
        }
        if (!xs.length) continue;
        xs.sort((a, b) => a.x - b.x);
        let wind = 0;
        for (let i = 0; i < xs.length - 1; i++) {
          wind += xs[i]!.w;
          if (wind === 0) continue;
          const from = xs[i]!.x;
          const to = xs[i + 1]!.x;
          const px0 = Math.max(x0, Math.floor(from));
          const px1 = Math.min(x1, Math.ceil(to));
          for (let px = px0; px <= px1; px++) {
            const overlap =
              Math.min(px + 1, to) - Math.max(px, from);
            if (overlap <= 0) continue;
            const idx = (py - y0) * (x1 - x0 + 1) + (px - x0);
            cov[idx] = (cov[idx] ?? 0) + Math.min(1, overlap) / SS;
          }
        }
      }
    }
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const a = Math.min(1, cov[(py - y0) * (x1 - x0 + 1) + (px - x0)] ?? 0);
        if (a > 0.002) this.blend(px, py, [c[0], c[1], c[2], c[3] * a]);
      }
    }
  }

  toPng(): Uint8Array {
    return encodePng({
      width: this.width,
      height: this.height,
      data: this.data,
      channels: 4,
      depth: 8,
    });
  }
}

/* ------------------------------- obrázky -------------------------------- */

export function decodeImage(bytes: Uint8Array): Bitmap | null {
  try {
    // JPEG magic
    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      const out = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true });
      return {
        width: out.width,
        height: out.height,
        data: new Uint8Array(out.data),
      };
    }
    const png = decodePng(bytes);
    const src = png.data as unknown as ArrayLike<number>;
    const ch = png.channels ?? 4;
    const scale = png.depth === 16 ? 1 / 257 : 1;
    const data = new Uint8Array(png.width * png.height * 4);
    for (let i = 0; i < png.width * png.height; i++) {
      const s = i * ch;
      const r = (src[s] ?? 0) * scale;
      const g = ch >= 3 ? (src[s + 1] ?? 0) * scale : r;
      const b = ch >= 3 ? (src[s + 2] ?? 0) * scale : r;
      const a = ch === 4 ? (src[s + 3] ?? 255) * scale : ch === 2 ? (src[s + 1] ?? 255) * scale : 255;
      data[i * 4] = r;
      data[i * 4 + 1] = g;
      data[i * 4 + 2] = b;
      data[i * 4 + 3] = a;
    }
    return { width: png.width, height: png.height, data };
  } catch {
    return null;
  }
}

export async function fetchImage(url: string): Promise<Bitmap | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return decodeImage(new Uint8Array(await res.arrayBuffer()));
  } catch {
    return null;
  }
}

/* --------------------------------- text --------------------------------- */

const FONT_URLS: Record<number, string> = {
  400: "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_400Regular.ttf",
  700: "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_700Bold.ttf",
  900: "https://cdn.jsdelivr.net/npm/@expo-google-fonts/inter@0.2.3/Inter_900Black.ttf",
};

const fontCache = new Map<number, Promise<Font>>();

export async function loadFont(weight: 400 | 700 | 900): Promise<Font> {
  let p = fontCache.get(weight);
  if (!p) {
    p = (async () => {
      const res = await fetch(FONT_URLS[weight]!);
      if (!res.ok) throw new Error(`font HTTP ${res.status}`);
      return parseFont(await res.arrayBuffer());
    })();
    p.catch(() => fontCache.delete(weight));
    fontCache.set(weight, p);
  }
  return p;
}

export type TextOptions = {
  size: number;
  weight?: 400 | 700 | 900;
  color: RGBA;
  align?: "left" | "right" | "center";
  letterSpacing?: number;
};

/** Glyfy bez OpenType shapingu (opentype.js ho pri Inter nezvláda). */
function glyphsOf(font: Font, text: string) {
  return Array.from(text).map((ch) => font.charToGlyph(ch));
}

export function measureText(font: Font, text: string, opts: TextOptions): number {
  const scale = opts.size / font.unitsPerEm;
  const spacing = (opts.letterSpacing ?? 0) * Math.max(0, Array.from(text).length - 1);
  let w = 0;
  for (const g of glyphsOf(font, text)) w += (g.advanceWidth ?? 0) * scale;
  return w + spacing;
}

/** Vykreslí text; `y` je účaria (baseline). */
export function drawText(
  raster: Raster,
  font: Font,
  text: string,
  x: number,
  y: number,
  opts: TextOptions,
) {
  const width = measureText(font, text, opts);
  let cursor =
    opts.align === "right" ? x - width : opts.align === "center" ? x - width / 2 : x;
  const spacing = opts.letterSpacing ?? 0;
  const scale = opts.size / font.unitsPerEm;
  for (const glyph of glyphsOf(font, text)) {
    const path = glyph.getPath(cursor, y, opts.size);
    const polys = pathToPolygons(path.commands as PathCommand[]);
    if (polys.length) raster.fillPolygons(polys, opts.color);
    cursor += (glyph.advanceWidth ?? 0) * scale + spacing;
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

function pathToPolygons(commands: PathCommand[]): [number, number][][] {
  const polys: [number, number][][] = [];
  let current: [number, number][] = [];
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
      const steps = 8;
      const sx = cx;
      const sy = cy;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        push(
          mt * mt * sx + 2 * mt * t * cmd.x1! + t * t * cmd.x!,
          mt * mt * sy + 2 * mt * t * cmd.y1! + t * t * cmd.y!,
        );
      }
    } else if (cmd.type === "C") {
      const steps = 10;
      const sx = cx;
      const sy = cy;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        push(
          mt * mt * mt * sx +
            3 * mt * mt * t * cmd.x1! +
            3 * mt * t * t * cmd.x2! +
            t * t * t * cmd.x!,
          mt * mt * mt * sy +
            3 * mt * mt * t * cmd.y1! +
            3 * mt * t * t * cmd.y2! +
            t * t * t * cmd.y!,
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
