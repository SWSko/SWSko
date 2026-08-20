/**
 * Serverové vykreslenie „nášho“ radaru ako PNG — mapa okresov Slovenska
 * s prekryvom aktuálnej radarovej snímky SHMÚ.
 *
 * Celé je to v čistom JS (bez WASM rasterizácie SVG), aby automatické
 * príspevky na Facebook fungovali spoľahlivo aj v edge runtime.
 */
import { encode as encodePng } from "fast-png";
import { loadDistricts } from "@/lib/lightning.server";
import {
  dbzColor,
  fetchShmuGrid,
  listShmuFrames,
  DBZ_MIN_DRAW,
  type ShmuGrid,
} from "@/lib/shmu-radar.server";

const W = 1200;
const H = 800;
const PAD = 28;

const BG: [number, number, number] = [10, 17, 32];
const LAND: [number, number, number] = [22, 34, 54];
const BORDER: [number, number, number] = [60, 84, 116];

type Ring = [number, number][];

function ringsOf(geom: { type: string; coordinates: unknown } | undefined): Ring[] {
  if (!geom) return [];
  if (geom.type === "Polygon") return (geom.coordinates as Ring[]) ?? [];
  if (geom.type === "MultiPolygon") return ((geom.coordinates as Ring[][]) ?? []).flat();
  return [];
}

function mercY(lat: number): number {
  const p = Math.max(-85, Math.min(85, lat)) * (Math.PI / 180);
  return Math.log(Math.tan(Math.PI / 4 + p / 2));
}

class Canvas {
  data = new Uint8Array(W * H * 4);

  fill(rgb: [number, number, number]) {
    for (let i = 0; i < W * H; i++) {
      this.data[i * 4] = rgb[0];
      this.data[i * 4 + 1] = rgb[1];
      this.data[i * 4 + 2] = rgb[2];
      this.data[i * 4 + 3] = 255;
    }
  }

  blend(x: number, y: number, rgb: [number, number, number], alpha: number) {
    if (x < 0 || y < 0 || x >= W || y >= H || alpha <= 0) return;
    const o = (y * W + x) * 4;
    const a = Math.min(1, alpha);
    this.data[o] = Math.round(this.data[o] * (1 - a) + rgb[0] * a);
    this.data[o + 1] = Math.round(this.data[o + 1] * (1 - a) + rgb[1] * a);
    this.data[o + 2] = Math.round(this.data[o + 2] * (1 - a) + rgb[2] * a);
    this.data[o + 3] = 255;
  }

  line(x0: number, y0: number, x1: number, y1: number, rgb: [number, number, number], a = 1) {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const ex = Math.round(x1);
    const ey = Math.round(y1);
    const dx = Math.abs(ex - x);
    const dy = -Math.abs(ey - y);
    const sx = x < ex ? 1 : -1;
    const sy = y < ey ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.blend(x, y, rgb, a);
      if (x === ex && y === ey) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  png(): Uint8Array {
    return encodePng({ width: W, height: H, data: this.data, channels: 4, depth: 8 });
  }
}

/** Even-odd scanline výplň zoznamu prstencov (v pixelových súradniciach). */
function fillRings(canvas: Canvas, rings: Ring[], rgb: [number, number, number]) {
  let minY = H;
  let maxY = 0;
  for (const r of rings) {
    for (const [, y] of r) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  minY = Math.max(0, Math.floor(minY));
  maxY = Math.min(H - 1, Math.ceil(maxY));
  for (let y = minY; y <= maxY; y++) {
    const cy = y + 0.5;
    const xs: number[] = [];
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i]!;
        const [xj, yj] = ring[j]!;
        if (yi > cy !== yj > cy) xs.push(xi + ((cy - yi) / (yj - yi)) * (xj - xi));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.round(xs[k]!));
      const to = Math.min(W - 1, Math.round(xs[k + 1]!));
      
      for (let x = from; x <= to; x++) canvas.blend(x, y, rgb, 1);
    }
  }
}

/** Vráti mriežku najnovšieho radarového snímku (alebo null, ak nie je dostupný). */
async function latestGrid(): Promise<ShmuGrid | null> {
  try {
    const frames = await listShmuFrames(1);
    if (!frames.length) return null;
    return await fetchShmuGrid(frames[frames.length - 1]!.file);
  } catch {
    return null;
  }
}

export type RadarImageResult = {
  png: Uint8Array;
  /** čas radarovej snímky v ISO (UTC), null ak radar nebol dostupný */
  radarTime: string | null;
};

export type MapRenderOptions = {
  /** prekryť mapu aktuálnou radarovou snímkou */
  radar?: boolean;
  /** výplň okresov farbou (hex `#rrggbb`) — napr. podľa javu hlásenia */
  okresFill?: Record<string, string>;
  /** bodové značky (napr. blesky) */
  dots?: { lat: number; lon: number; color: string; r?: number }[];
};

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h,
    16,
  );
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Vykreslí mapu okresov (voliteľne s radarom, výplňou okresov a bodmi). */
export async function renderRadarMapPng(
  origin: string,
  options: MapRenderOptions = { radar: true },
): Promise<RadarImageResult> {
  const withRadar = options.radar !== false;

  const features = await loadDistricts(origin);
  const canvas = new Canvas();
  canvas.fill(BG);

  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const f of features) {
    for (const ring of ringsOf(f.geometry)) {
      for (const [lon, lat] of ring) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }
  if (!Number.isFinite(minLon)) {
    // bez geometrie aspoň prázdna mapa
    return { png: canvas.png(), radarTime: null };
  }

  const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = (maxLon - minLon) * kx;
  const spanY = maxLat - minLat;
  const scale = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
  const offX = PAD + (W - 2 * PAD - spanX * scale) / 2;
  const offY = PAD + (H - 2 * PAD - spanY * scale) / 2;
  const project = (lon: number, lat: number): [number, number] => [
    offX + (lon - minLon) * kx * scale,
    offY + (maxLat - lat) * scale,
  ];
  const unproject = (px: number, py: number): [number, number] => [
    minLon + (px - offX) / (kx * scale),
    maxLat - (py - offY) / scale,
  ];

  // pevnina
  const projected: Ring[][] = features.map((f) =>
    ringsOf(f.geometry).map((ring) => ring.map(([lon, lat]) => project(lon, lat)) as Ring),
  );
  for (const rings of projected) fillRings(canvas, rings, LAND);

  // farebná výplň okresov (hlásenia)
  if (options.okresFill) {
    features.forEach((f, i) => {
      const name = f.properties?.name;
      const hex = name ? options.okresFill![name] : undefined;
      if (!hex) return;
      fillRings(canvas, projected[i]!, hexToRgb(hex));
    });
  }

  // radarový prekryv len nad pevninou (mimo mapy nekreslíme)
  const grid = withRadar ? await latestGrid() : null;
  if (grid) {

    const yN = mercY(grid.bounds.north);
    const yS = mercY(grid.bounds.south);
    const insideLand = new Uint8Array(W * H);
    for (const rings of projected) {
      let minY = H;
      let maxY = 0;
      for (const r of rings)
        for (const [, y] of r) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
        const cy = y + 0.5;
        const xs: number[] = [];
        for (const ring of rings) {
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [xi, yi] = ring[i]!;
            const [xj, yj] = ring[j]!;
            if (yi > cy !== yj > cy) xs.push(xi + ((cy - yi) / (yj - yi)) * (xj - xi));
          }
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const from = Math.max(0, Math.round(xs[k]!));
          const to = Math.min(W - 1, Math.round(xs[k + 1]!));
          for (let x = from; x <= to; x++) insideLand[y * W + x] = 1;
        }
      }
    }

    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        if (!insideLand[py * W + px]) continue;
        const [lon, lat] = unproject(px + 0.5, py + 0.5);
        const fx = (lon - grid.bounds.west) / (grid.bounds.east - grid.bounds.west);
        const fy = (yN - mercY(lat)) / (yN - yS);
        if (fx < 0 || fx >= 1 || fy < 0 || fy >= 1) continue;
        const gx = Math.floor(fx * grid.cols);
        const gy = Math.floor(fy * grid.rows);
        const v = grid.dbz[gy * grid.cols + gx];
        if (!Number.isFinite(v) || v < DBZ_MIN_DRAW) continue;
        const alpha = Math.min(1, 0.55 + (v - DBZ_MIN_DRAW) / 40);
        canvas.blend(px, py, dbzColor(v), alpha);
      }
    }
  }

  // hranice okresov navrch
  for (const rings of projected) {
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        canvas.line(ring[i - 1]![0], ring[i - 1]![1], ring[i]![0], ring[i]![1], BORDER, 0.85);
      }
    }
  }

  // bodové značky (blesky)
  for (const d of options.dots ?? []) {
    const [cx, cy] = project(d.lon, d.lat);
    const rgb = hexToRgb(d.color);
    const r = d.r ?? 3;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const dist = Math.hypot(dx, dy);
        if (dist > r) continue;
        canvas.blend(Math.round(cx + dx), Math.round(cy + dy), rgb, dist > r - 1 ? 0.5 : 1);
      }
    }
  }

  return { png: canvas.png(), radarTime: grid?.time ?? null };

}
