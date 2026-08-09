import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawFooter,
  drawHeader,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { compassLabel, type StormCell } from "@/lib/storm-cells";

const W = 1200;
const H = 1200;
const SCALE = 2;

const STORM = "#f59e0b";

export type LightningImageInput = {
  cells: StormCell[];
  strikes: { lat: number; lon: number; time: number }[];
  windowMinutes: number;
};

/** Vygeneruje zdieľateľnú PNG grafiku s búrkovými bunkami a smerom pohybu. */
export async function renderLightningImage({
  cells,
  strikes,
  windowMinutes,
}: LightningImageInput): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  drawHeader(ctx, logo, "Búrkové bunky a smer pohybu");

  const mapBox = { x: 40, y: 140, w: W - 80, h: 620 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.bgLight);

  // búrkové bunky
  cells.forEach((cell, idx) => {
    const pts = cell.hull.length >= 3 ? cell.hull : [];
    ctx.beginPath();
    if (pts.length) {
      pts.forEach(([lat, lon], i) => {
        const [px, py] = project(lon, lat);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    } else {
      const [cxp, cyp] = project(cell.center[1], cell.center[0]);
      ctx.arc(cxp, cyp, 16, 0, Math.PI * 2);
    }
    ctx.fillStyle = STORM;
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // číslo bunky
    const [lx, ly] = project(cell.center[1], cell.center[0]);
    ctx.fillStyle = PALETTE.bg;
    ctx.beginPath();
    ctx.arc(lx, ly, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fde68a";
    ctx.font = "700 18px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(idx + 1), lx, ly + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  });

  // jednotlivé výboje
  for (const s of strikes) {
    const [px, py] = project(s.lon, s.lat);
    ctx.beginPath();
    ctx.arc(px, py, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
  }

  // súhrn
  let y = mapBox.y + mapBox.h + 44;
  ctx.fillStyle = PALETTE.text;
  ctx.font = "800 28px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    `${strikes.length} výbojov za posledných ${windowMinutes} minút · ${cells.length} ${
      cells.length === 1
        ? "búrková bunka"
        : cells.length >= 2 && cells.length <= 4
          ? "búrkové bunky"
          : "búrkových buniek"
    }`,
    40,
    y,
  );
  y += 40;

  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  if (cells.length) {
    for (const [i, cell] of cells.slice(0, 5).entries()) {
      ctx.fillStyle = STORM;
      ctx.beginPath();
      ctx.arc(52, y - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      const dir =
        cell.bearing != null
          ? `postupuje na ${compassLabel(cell.bearing)}`
          : "smer zatiaľ neurčený";
      ctx.fillText(
        `${i + 1}. ${cell.label ?? "neurčená oblasť"} · ${cell.count} výbojov · ${dir}`,
        72,
        y,
      );
      y += 36;
    }
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText("Momentálne nie sú nad Slovenskom zaznamenané búrkové bunky.", 40, y);
  }

  drawFooter(ctx, "Dáta: Blitzortung.org");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function lightningImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-blesky-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
