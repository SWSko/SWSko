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
  type ReportImageResult,
} from "@/lib/report-image";
import { compassLabel } from "@/lib/storm-cells";
import { fetchRadarMotionField, radarMotionAt } from "@/lib/radar-motion";

const W = 1200;
const ACCENT = "#38bdf8";

/** Rovnaké hranice, aké používa radarová vrstva SHMÚ na mape. */
export const SHMU_BOUNDS = { south: 46.04688049237037, west: 13.6, north: 50.7, east: 23.804495372410756 };

export type RadarArrow = { lat: number; lon: number; bearing: number };

/** Načíta najnovší snímok radaru SHMÚ (PNG + čas). */
export async function loadLatestRadarFrame(): Promise<{
  image: HTMLImageElement | null;
  time: number | null;
}> {
  try {
    const res = await fetch("/api/public/radar/shmu/frames");
    const data = (await res.json()) as { frames?: { file: string; time: string }[] };
    const frame = (data.frames ?? []).at(-1);
    if (!frame) return { image: null, time: null };
    const image = await loadImage(`/api/public/radar/shmu/image?f=${encodeURIComponent(frame.file)}`);
    return { image, time: new Date(frame.time).getTime() };
  } catch {
    return { image: null, time: null };
  }
}

/** Body v mriežke nad SR, kde sa dá určiť smer pohybu zrážkového poľa. */
export async function computeRadarArrows(): Promise<RadarArrow[]> {
  const field = await fetchRadarMotionField();
  if (!field) return [];
  const arrows: RadarArrow[] = [];
  for (let lat = 47.85; lat <= 49.55; lat += 0.32) {
    for (let lon = 17.0; lon <= 22.5; lon += 0.5) {
      const m = radarMotionAt(field, lat, lon);
      if (m) arrows.push({ lat, lon, bearing: m.bearing });
    }
  }
  return arrows;
}

/** Vykreslí šípku smeru pohybu (bearing 0 = na sever). */
export function drawMotionArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bearing: number,
  len = 34,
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
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  const head = 11;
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
export async function renderRadarImage(): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo, frame, arrows] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
    loadLatestRadarFrame(),
    computeRadarArrows(),
  ]);

  const time = new Date(frame.time ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const avg = averageBearing(arrows);

  drawHeader(ctx, logo, "Radar zrážok nad Slovenskom");
  drawTitle(
    ctx,
    "Radarový snímok",
    avg != null
      ? `Snímok o ${time} · zrážky ${compassLabel(avg).startsWith("postupuje") ? compassLabel(avg) : `postupujú na ${compassLabel(avg)}`}`
      : `Snímok o ${time} · smer pohybu neurčený`,
    ACCENT,
  );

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

  for (const a of arrows) {
    const [ax, ay] = project(a.lon, a.lat);
    drawMotionArrow(ctx, ax, ay, a.bearing);
  }

  const y = mapBox.y + mapBox.h + 18;
  const chipW = drawChip(ctx, 48, y, `Radar SHMÚ · ${time}`, ACCENT);
  drawChip(
    ctx,
    48 + chipW + 14,
    y,
    avg != null ? `Smer pohybu: ${compassLabel(avg).replace("postupuje na ", "")}` : "Smer pohybu neurčený",
    "#a78bfa",
  );

  drawFooter(ctx, "Dáta: SHMÚ · RainViewer");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function radarImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-radar-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
