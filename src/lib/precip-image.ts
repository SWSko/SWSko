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
import { PRECIP_LEVELS } from "@/lib/precip-field";
import type { OkresPrecip, PrecipCell } from "@/lib/precip-cells";

const W = 1200;
const ACCENT = "#38bdf8";

export type PrecipImageInput = {
  cells: PrecipCell[];
  okresy: OkresPrecip[];
  frameTime: number;
};

/** Zdieľateľná PNG grafika s oblasťami zrážok nad Slovenskom. */
export async function renderPrecipImage({
  cells,
  okresy,
  frameTime,
}: PrecipImageInput): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  const time = new Date(frameTime).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
  });

  drawHeader(ctx, logo, "Zrážky nad Slovenskom");
  drawTitle(
    ctx,
    cells.length ? "Kde práve prší" : "Bez zrážok",
    `Radarový snímok o ${time} · ${okresy.length} zasiahnutých okresov`,
    ACCENT,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 640 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  const drawHull = (hull: [number, number][], color: string, alpha: number, line: number) => {
    if (hull.length < 3) return;
    ctx.beginPath();
    hull.forEach(([lat, lon], i) => {
      const [px, py] = project(lon, lat);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = line;
    ctx.stroke();
  };

  for (const cell of cells) {
    drawHull(cell.hull, PRECIP_LEVELS[cell.maxLevel].color, 0.35, 2.5);
    drawHull(cell.coreHull, PRECIP_LEVELS[cell.maxLevel === 5 ? 5 : 4].color, 0.55, 1.5);
  }

  let y = mapBox.y + mapBox.h + 18;
  drawChip(
    ctx,
    48,
    y,
    cells.length
      ? `${okresy.length} ${okresy.length === 1 ? "okres so zrážkami" : "okresov so zrážkami"}`
      : "Bez zrážok nad Slovenskom",
    ACCENT,
  );
  y += 92;

  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  if (cells.length) {
    for (const cell of cells.slice(0, 4)) {
      ctx.fillStyle = PRECIP_LEVELS[cell.maxLevel].color;
      ctx.beginPath();
      ctx.arc(56, y - 8, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      const dir =
        cell.bearing != null ? `postupuje na ${compassLabel(cell.bearing)}` : "smer neurčený";
      ctx.fillText(
        `${cell.label} · ${PRECIP_LEVELS[cell.maxLevel].label} · ${cell.areaKm2} km² · ${dir}`,
        76,
        y,
      );
      y += 34;
    }
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText("Radar momentálne nad Slovenskom nezaznamenáva zrážky.", 48, y);
  }

  drawFooter(ctx, "Dáta: RainViewer");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function precipImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-zrazky-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
