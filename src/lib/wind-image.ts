import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawFooter,
  drawHeader,
  drawStatCard,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import type { WindGust } from "@/lib/wind.functions";

const W = 1200;
const H = 1200;

/** Zdieľateľná PNG grafika s nameranými nárazmi vetra. */
export async function renderWindImage(gusts: WindGust[]): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  drawHeader(ctx, logo, "Namerané nárazy vetra");

  const mapBox = { x: 40, y: 140, w: W - 80, h: 620 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.bgLight);

  for (const g of gusts) {
    const level = windLevel(g.gust);
    if (level === "none") continue;
    const color = WIND_LEVEL_COLOR[level];
    const [px, py] = project(g.lon, g.lat);
    const r = 10 + Math.min(18, (g.gust - 12) * 1.4);

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.text;
    ctx.font = "700 16px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(toKmh(g.gust)), px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  let y = mapBox.y + mapBox.h + 40;
  ctx.fillStyle = PALETTE.text;
  ctx.font = "800 26px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    gusts.length
      ? `${gusts.length} staníc s nárazmi nad 54 km/h za poslednú hodinu`
      : "Za poslednú hodinu bez výrazných nárazov vetra",
    40,
    y,
  );
  y += 38;

  const sorted = [...gusts].sort((a, b) => b.gust - a.gust).slice(0, 6);
  const cardW = 360;
  const cardH = 60;
  const gap = 16;
  let cx = 40;
  const cy = y;
  for (const [i, g] of sorted.entries()) {
    if (cx + cardW > W - 40 && i > 0) {
      cx = 40;
      y += cardH + gap;
    }
    const level = windLevel(g.gust);
    const color = level === "none" ? PALETTE.muted : WIND_LEVEL_COLOR[level];
    drawStatCard(ctx, cx, y, cardW, cardH, g.name, `${toKmh(g.gust)} km/h`, color);
    cx += cardW + gap;
  }

  drawFooter(ctx, "Dáta: SHMÚ open data");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function windImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-vietor-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
