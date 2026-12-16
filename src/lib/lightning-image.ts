import { finishMap } from "@/lib/export-view";
import { drawHeatOverlay, getHeatMode } from "@/lib/heat";
import type { FeatureCollection } from "geojson";
import { drawAreaBaseMap } from "@/lib/area-map-image";
import type { MapArea } from "@/lib/map-area";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawChip,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  type ImageRenderEnvironment,
  type ReportImageResult,
} from "@/lib/report-image";
import { compassLabel, type StormCell } from "@/lib/storm-cells";

const W = 1200;
const H = 1200;

const STORM = "#f59e0b";

export type LightningImageInput = {
  cells: StormCell[];
  strikes: { lat: number; lon: number; time: number }[];
  windowMinutes: number;
  /** výrez mapy (predvolene Slovensko) */
  area?: MapArea;
};

/** Vygeneruje zdieľateľnú PNG grafiku s búrkovými bunkami a smerom pohybu. */
export async function renderLightningImage(
  { cells, strikes, windowMinutes, area = "sk" }: LightningImageInput,
  environment?: ImageRenderEnvironment,
): Promise<ReportImageResult> {
  const sortedCells = [...cells].sort((a, b) =>
    new Intl.Collator("sk").compare(a.label ?? "", b.label ?? ""),
  );
  const { canvas, ctx } = createCanvas(environment);
  await drawAtmosphericBackground(ctx, environment);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url, environment),
    (environment?.fetch("/data/sk-districts.geojson") ?? fetch("/data/sk-districts.geojson")).then(
      (r) => r.json() as Promise<FeatureCollection>,
    ),
  ]);

  drawHeader(ctx, logo, "Búrkové bunky a smer pohybu");
  drawTitle(
    ctx,
    sortedCells.length
      ? area === "region"
        ? "Búrky na Slovensku a v okolí"
        : "Búrky nad Slovenskom"
      : "Bez búrkovej aktivity",
    `${strikes.length} výbojov za posledných ${windowMinutes} minút`,
    STORM,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 640 };
  const project = await drawAreaBaseMap(ctx, geo, mapBox, area);
  const heatOn = getHeatMode("lightning");
  if (heatOn)
    drawHeatOverlay(
      ctx,
      geo,
      project,
      strikes.map((s) => ({ lat: s.lat, lon: s.lon, v: 1 })),
      "lightning",
      "density",
    );

  // búrkové bunky
  sortedCells.forEach((cell, idx) => {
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
  finishMap(ctx);
  let y = mapBox.y + mapBox.h + 18;
  drawChip(
    ctx,
    48,
    y,
    `${sortedCells.length} ${
      sortedCells.length === 1
        ? "búrková bunka"
        : sortedCells.length >= 2 && sortedCells.length <= 4
          ? "búrkové bunky"
          : "búrkových buniek"
    }`,
    STORM,
  );
  y += 92;

  if (sortedCells.length) {
    // Vypíšeme všetky bunky – rozvrhnutie sa prispôsobí ich počtu.
    const bottom = H - 96;
    const available = Math.max(60, bottom - y);
    const cols = sortedCells.length > 12 ? 3 : sortedCells.length > 5 ? 2 : 1;
    const rows = Math.ceil(sortedCells.length / cols);
    const rowH = Math.max(18, Math.min(34, available / rows));
    const fontSize = Math.max(12, Math.min(22, Math.round(rowH * 0.62)));
    const colW = (W - 96) / cols;
    ctx.font = `500 ${fontSize}px system-ui, -apple-system, Segoe UI, sans-serif`;

    sortedCells.forEach((cell, i) => {
      const col = Math.floor(i / rows);
      const row = i % rows;
      const x = 48 + col * colW;
      const ly = y + row * rowH;
      ctx.fillStyle = STORM;
      ctx.beginPath();
      ctx.arc(x + 8, ly - fontSize * 0.35, Math.max(4, fontSize * 0.28), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      const dir = cell.bearing != null ? `→ ${compassLabel(cell.bearing)}` : "→ ?";
      let text = `${i + 1}. ${cell.label ?? "neurčená oblasť"} · ${cell.count} výb. ${dir}`;
      const maxW = colW - 44;
      while (ctx.measureText(text).width > maxW && text.length > 6) {
        text = `${text.slice(0, -2)}…`;
      }
      ctx.fillText(text, x + 26, ly);
    });
  } else {
    ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText("Momentálne nie sú nad Slovenskom zaznamenané búrkové bunky.", 48, y);
  }

  drawFooter(ctx, "Dáta: Blitzortung.org");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  const skipDataUrl = environment?.skipDataUrl;
  return { dataUrl: skipDataUrl ? "" : canvas.toDataURL("image/png"), blob };
}

export function lightningImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-blesky-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
