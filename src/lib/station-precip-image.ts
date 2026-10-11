import type { FeatureCollection } from "geojson";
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

/** Farba úhrnu v exportnom obrázku podľa schválenej sedemstupňovej legendy. */
export function precipColor(mm: number): string {
  if (mm <= 5) return "#164500";
  if (mm <= 15) return "#00ff00";
  if (mm <= 30) return "#00ffff";
  if (mm <= 50) return "#0000ff";
  if (mm <= 75) return "#ff00ff";
  if (mm <= 100) return "#ff0000";
  return "#690000";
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
) {
  const priority = [...stations].sort((a, b) => b.mm - a.mm);
  const placed: Array<{ x: number; y: number }> = [];

  for (const s of priority) {
    const [px, py] = project(s.lon, s.lat);
    if (placed.some((p) => Math.abs(p.x - px) < 48 && Math.abs(p.y - py) < 20)) continue;
    placed.push({ x: px, y: py });

    const color = precipColor(s.mm);
    if (s.mm <= 0) {
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.globalAlpha = 1;
      continue;
    }

    const label = fmtMm(s.mm);
    ctx.font = "800 17px system-ui, -apple-system, Segoe UI, sans-serif";
    const bw = ctx.measureText(label).width + 16;
    const bh = 25;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 14);
    ctx.fillStyle = "rgba(7,11,20,0.82)";
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 14);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = color;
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
    `Úhrn zrážok za ${periodLabel(hours)}`,
    `${wet.length} staníc so zrážkami · stav ${time} · ${date}`,
    wet[0] ? precipColor(wet[0].mm) : PALETTE.accent,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 640 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);
  drawStationLabels(ctx, stations, project);

  const y = mapBox.y + mapBox.h + 40;
  const cardW = (W - 96 - 32) / 3;
  const cardH = 74;
  wet.slice(0, 3).forEach((s, i) => {
    drawStatCard(
      ctx,
      48 + i * (cardW + 16),
      y,
      cardW,
      cardH,
      s.name,
      `${fmtMm(s.mm)} mm`,
      precipColor(s.mm),
    );
  });

  drawFooter(ctx, "Dáta: SHMÚ open data");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function stationPrecipImageFilename(hours: number): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-zrazky-stanice-${hours}h-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
