import { finishMap } from "@/lib/export-view";
import { drawHeatOverlay, getExportOptions, getHeatMode } from "@/lib/heat";
import type { FeatureCollection } from "geojson";
import { precipRangeLabel, type PrecipRange } from "./precip-range";

export type PrecipExportPeriod = { range: PrecipRange; note: string };
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawFooter,
  drawHeader,
  drawStatCard,
  drawTitle,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";

const W = 1200;

export type PrecipStation = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  mm: number;
};

import {
  PRECIP_BANDS,
  precipBandLabel,
  precipColor,
  precipTextColor,
  type PrecipBand,
} from "@/lib/precip-bands";

export { PRECIP_BANDS, precipColor, precipTextColor };

/** Vodorovná stupnica úhrnov pod mapou (rovnaký štýl ako veterná legenda). */
export function drawPrecipScale(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  bands: PrecipBand[] = PRECIP_BANDS,
) {
  const segW = w / bands.length;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [i, band] of bands.entries()) {
    const sx = x + i * segW;
    ctx.fillStyle = band.color;
    ctx.beginPath();
    ctx.roundRect(sx + 2, y, segW - 4, 26, 6);
    ctx.fill();
    ctx.fillStyle = band.dark ? "#ffffff" : "#0b1220";
    ctx.font = "800 14px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(precipBandLabel(band), sx + segW / 2, y + 14);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/** Formát úhrnu do štítku. */
export function fmtMm(mm: number): string {
  if (mm > 0 && mm < 0.1) return "<0,1";
  return mm >= 10 ? String(Math.round(mm)) : mm.toFixed(1).replace(".", ",");
}

/** Popis obdobia v slovenčine. */
export function periodLabel(hours: number): string {
  if (hours === 1) return "1 hodinu";
  if (hours >= 2 && hours <= 4) return `${hours} hodiny`;
  return `${hours} hodín`;
}

/** Vykreslí štítky staníc s úhrnom zrážok bez prekrytia. */
export function drawStationLabels(
  ctx: CanvasRenderingContext2D,
  stations: PrecipStation[],
  project: (lon: number, lat: number) => [number, number],
  bands: PrecipBand[] = PRECIP_BANDS,
) {
  const priority = [...stations].sort((a, b) => b.mm - a.mm);
  const placed: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  ctx.font = "800 15px system-ui, -apple-system, Segoe UI, sans-serif";
  const hit = (b: { x1: number; y1: number; x2: number; y2: number }) =>
    placed.some((p) => b.x1 < p.x2 && b.x2 > p.x1 && b.y1 < p.y2 && b.y2 > p.y1);

  for (const s of priority) {
    const [px, py] = project(s.lon, s.lat);
    const w = s.mm > 0 ? ctx.measureText(fmtMm(s.mm)).width + 12 : 8;
    const h = s.mm > 0 ? 21 : 8;
    const box = { x1: px - w / 2 - 1, y1: py - h / 2 - 1, x2: px + w / 2 + 1, y2: py + h / 2 + 1 };
    if (hit(box)) continue;
    placed.push(box);

    const color = precipColor(s.mm, bands);
    if (s.mm <= 0) {
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.globalAlpha = 1;
      continue;
    }

    const label = fmtMm(s.mm);
    ctx.font = "800 15px system-ui, -apple-system, Segoe UI, sans-serif";
    const bw = ctx.measureText(label).width + 12;
    const bh = 21;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 11);
    ctx.fillStyle = "rgba(7,11,20,0.82)";
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 11);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = precipTextColor(s.mm, bands);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }
}

/** Zdieľateľná PNG grafika s úhrnmi zrážok zo staníc SHMÚ. */
export async function renderStationPrecipImage(
  stations: PrecipStation[],
  hours: number,
  bands: PrecipBand[] = PRECIP_BANDS,
  period?: PrecipExportPeriod,
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  const wet = stations.filter((s) => s.mm > 0).sort((a, b) => b.mm - a.mm);
  const time = new Date().toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  const date = new Date().toLocaleDateString("sk-SK", { timeZone: "Europe/Bratislava" });

  drawHeader(ctx, logo, "Namerané zrážky");
  drawTitle(
    ctx,
    period ? "Úhrn zrážok za obdobie" : `Úhrn zrážok za ${periodLabel(hours)}`,
    period
      ? precipRangeLabel(period.range)
      : `${wet.length} staníc so zrážkami · stav ${time} · ${date}`,
    wet[0] ? precipColor(wet[0].mm, bands) : PALETTE.accent,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 620 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);
  const heatOn = getHeatMode("precip");
  const opts = getExportOptions();
  if (heatOn)
    drawHeatOverlay(
      ctx,
      geo,
      project,
      stations.map((s) => ({ lat: s.lat, lon: s.lon, v: s.mm })),
      "precip",
    );
  if (!heatOn || opts.showValues) drawStationLabels(ctx, stations, project, bands);
  finishMap(ctx);
  drawPrecipScale(ctx, 48, mapBox.y + mapBox.h + 14, W - 96, bands);
  if (period) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = "600 17px system-ui, sans-serif";
    ctx.fillText(period.note, 48, mapBox.y + mapBox.h + 68, W - 96);
  }

  const y = mapBox.y + mapBox.h + 100;
  const cardW = (W - 96 - 32) / 3;
  const cardH = 74;
  (opts.showTop ? wet.slice(0, 3) : []).forEach((s, i) => {
    drawStatCard(
      ctx,
      48 + i * (cardW + 16),
      y,
      cardW,
      cardH,
      s.name,
      `${fmtMm(s.mm)} mm`,
      precipColor(s.mm, bands),
    );
  });

  drawFooter(ctx, "Dáta: SHMÚ open data");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function stationPrecipImageFilename(hours: number, period?: PrecipExportPeriod): string {
  if (period)
    return `sws-zrazky-${period.range.from.replace(/[:.]/g, "-")}-az-${period.range.to.replace(/[:.]/g, "-")}.png`;
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-zrazky-stanice-${hours}h-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
