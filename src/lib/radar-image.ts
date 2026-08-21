import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawChip,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  type ImageRenderEnvironment,
  type ReportImageResult,
} from "@/lib/report-image";
import { drawDbzScale } from "@/lib/dbz-scale";
import { fetchRadarMotionField, radarIntensityAt, radarMotionAt } from "@/lib/radar-motion";

const W = 1200;
const ACCENT = "#38bdf8";

/** Rovnaké hranice, aké používa radarová vrstva SHMÚ na mape. */
export const SHMU_BOUNDS = { south: 46.04688049237037, west: 13.6, north: 50.7, east: 23.804495372410756 };

export type RadarArrow = { lat: number; lon: number; bearing: number; strength: number };

/** Maximálny počet vyznačených buniek. */
const MAX_ARROWS = 5;
/** Minimálny odstup dvoch vyznačených buniek v stupňoch. */
const MIN_SEP = 0.9;

/** Načíta najnovší snímok radaru SHMÚ (PNG + čas). */
export async function loadLatestRadarFrame(environment?: ImageRenderEnvironment): Promise<{
  image: HTMLImageElement | null;
  time: number | null;
}> {
  try {
    const res = await (environment?.fetch("/api/public/radar/shmu/frames") ??
      fetch("/api/public/radar/shmu/frames"));
    const data = (await res.json()) as { frames?: { file: string; time: string }[] };
    // Najnovší HDF snímok môže byť práve zapisovaný alebo ešte nemusí byť
    // vyrenderovaný v cache. Skúsime preto aj dve predchádzajúce snímky,
    // namiesto čakania až po limit celej požiadavky.
    const candidates = (data.frames ?? []).slice(-3).reverse();
    for (const frame of candidates) {
      const image = await loadImage(
        `/api/public/radar/shmu/image?f=${encodeURIComponent(frame.file)}`,
        environment,
      );
      if (image) return { image, time: new Date(frame.time).getTime() };
    }
    return { image: null, time: null };
  } catch {
    return { image: null, time: null };
  }
}

/**
 * Sampler odrazivosti priamo zo snímku SHMÚ.
 * Vracia skóre 0–255, kde vysoké hodnoty = oranžové/červené jadrá.
 */
function buildReflectivitySampler(image: HTMLImageElement): (lat: number, lon: number) => number {
  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d", { willReadFrequently: true });
  if (!octx) return () => 0;
  octx.drawImage(image, 0, 0, w, h);
  const data = octx.getImageData(0, 0, w, h).data;

  /** Skóre jedného pixelu: modrá/zelená = slabé, žltá/oranžová/červená = silné. */
  const pixelScore = (i: number) => {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 40) return 0;
    // fialová/purpurová (extrémne jadrá) aj červená/oranžová majú r výrazne nad b/g
    const warm = r - Math.max(g, b) * 0.7;
    if (warm <= 30) return 0;
    return Math.min(255, warm) * (a / 255);
  };

  return (lat: number, lon: number) => {
    const fx = (lon - SHMU_BOUNDS.west) / (SHMU_BOUNDS.east - SHMU_BOUNDS.west);
    const fy = (SHMU_BOUNDS.north - lat) / (SHMU_BOUNDS.north - SHMU_BOUNDS.south);
    const cx = Math.round(fx * w);
    const cy = Math.round(fy * h);
    const rad = Math.max(2, Math.round(w / 220));
    let sum = 0;
    let n = 0;
    for (let y = cy - rad; y <= cy + rad; y++) {
      if (y < 0 || y >= h) continue;
      for (let x = cx - rad; x <= cx + rad; x++) {
        if (x < 0 || x >= w) continue;
        sum += pixelScore((y * w + x) * 4);
        n++;
      }
    }
    return n ? sum / n : 0;
  };
}

/** Najsilnejšie zrážkové bunky (oranžové/červené jadrá) nad SR a smer ich pohybu (max 5). */
export async function computeRadarArrows(image?: HTMLImageElement | null): Promise<RadarArrow[]> {
  const field = await fetchRadarMotionField();
  if (!field) return [];
  const sampleFrame = image ? buildReflectivitySampler(image) : null;
  const candidates: RadarArrow[] = [];
  for (let lat = 47.7; lat <= 49.7; lat += 0.08) {
    for (let lon = 16.8; lon <= 22.7; lon += 0.12) {
      const strength = sampleFrame
        ? sampleFrame(lat, lon)
        : radarIntensityAt(field, lat, lon);
      if (strength < (sampleFrame ? 45 : 25)) continue;
      const m = radarMotionAt(field, lat, lon);
      if (!m) continue;
      candidates.push({ lat, lon, bearing: m.bearing, strength });
    }
  }
  candidates.sort((a, b) => b.strength - a.strength);
  const picked: RadarArrow[] = [];
  for (const c of candidates) {
    if (picked.length >= MAX_ARROWS) break;
    if (picked.some((p) => Math.hypot(p.lat - c.lat, (p.lon - c.lon) * 0.66) < MIN_SEP)) continue;
    picked.push(c);
  }
  return picked;
}

/** Vykreslí šípku smeru pohybu (bearing 0 = na sever). */
export function drawMotionArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bearing: number,
  len = 78,
) {
  const rad = (bearing * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const x0 = x - (dx * len) / 2;
  const y0 = y - (dy * len) / 2;
  const x1 = x + (dx * len) / 2;
  const y1 = y + (dy * len) / 2;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.shadowColor = "rgba(0,0,0,0.8)";
  ctx.shadowBlur = 6;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  const head = 16;
  const a = Math.atan2(dy, dx);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(a - 0.42), y1 - head * Math.sin(a - 0.42));
  ctx.lineTo(x1 - head * Math.cos(a + 0.42), y1 - head * Math.sin(a + 0.42));
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.fill();
  ctx.restore();
}

/** Priemerný smer zo všetkých šípok (kruhový priemer). */
export function averageBearing(arrows: RadarArrow[]): number | null {
  if (!arrows.length) return null;
  let sx = 0;
  let sy = 0;
  for (const a of arrows) {
    sx += Math.sin((a.bearing * Math.PI) / 180);
    sy += Math.cos((a.bearing * Math.PI) / 180);
  }
  if (!sx && !sy) return null;
  return ((Math.atan2(sx, sy) * 180) / Math.PI + 360) % 360;
}

/** Zdieľateľná PNG grafika s najaktuálnejším radarovým snímkom a smerom pohybu. */
export async function renderRadarImage(
  environment?: ImageRenderEnvironment,
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas(environment);
  await drawAtmosphericBackground(ctx, environment);

  const [logo, geo, frame] = await Promise.all([
    loadImage(logoAsset.url, environment),
    (environment?.fetch("/data/sk-districts.geojson") ?? fetch("/data/sk-districts.geojson")).then(
      (r) => r.json() as Promise<FeatureCollection>,
    ),
    loadLatestRadarFrame(environment),
  ]);

  const time = new Date(frame.time ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  drawHeader(ctx, logo, "Radar zrážok nad Slovenskom");
  drawTitle(ctx, "Radarový snímok", `Snímok o ${time}`, ACCENT);

  const mapBox = { x: 48, y: 196, w: W - 96, h: 700 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  if (frame.image) {
    const [x0, y0] = project(SHMU_BOUNDS.west, SHMU_BOUNDS.north);
    const [x1, y1] = project(SHMU_BOUNDS.east, SHMU_BOUNDS.south);
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
    ctx.clip();
    ctx.globalAlpha = 0.85;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(frame.image, x0, y0, x1 - x0, y1 - y0);
    ctx.restore();
  }

  const y = mapBox.y + mapBox.h + 18;
  drawChip(ctx, 48, y, `Radar SHMÚ · ${time}`, ACCENT);

  drawDbzScale(ctx, 48, y + 76, W - 96);

  drawFooter(ctx, "Dáta: SHMÚ · RainViewer");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  const skipDataUrl = environment?.skipDataUrl;
  return { dataUrl: skipDataUrl ? "" : canvas.toDataURL("image/png"), blob };
}

export function radarImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-radar-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
