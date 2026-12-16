import { finishMap } from "@/lib/export-view";
import { drawAreaBaseMap } from "@/lib/area-map-image";
import { drawHeatOverlay, getHeatMode } from "@/lib/heat";
import {
  PALETTE,
  drawChip,
  drawGlassPanel,
  drawSectionTitle,
  type ReportImageResult,
} from "@/lib/report-image";
import {
  FONT,
  STORY_H,
  STORY_M as M,
  STORY_W as W,
  canvasToResult,
  createStoryCanvas,
  drawStoryFooter,
  drawStoryHeader,
  drawStoryTitle,
  ellipsize,
  loadStoryAssets,
  storyBackground,
} from "@/lib/story-image";
import { compassLabel } from "@/lib/storm-cells";
import type { LightningImageInput } from "@/lib/lightning-image";

const STORM = "#f59e0b";

/** Instagram Story verzia mapy bleskov (1080 × 1920). */
export async function renderLightningStoryImage({
  cells,
  strikes,
  windowMinutes,
  area = "sk",
}: LightningImageInput): Promise<ReportImageResult> {
  const sortedCells = [...cells].sort((a, b) =>
    new Intl.Collator("sk").compare(a.label ?? "", b.label ?? ""),
  );
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();

  drawStoryHeader(ctx, logo, "Búrkové bunky a smer pohybu");
  const titleY = 220;
  drawStoryTitle(
    ctx,
    sortedCells.length
      ? area === "region"
        ? "Búrky na Slovensku a v okolí"
        : "Búrky nad Slovenskom"
      : "Bez búrkovej aktivity",
    `${strikes.length} výbojov za posledných ${windowMinutes} minút`,
    STORM,
    titleY,
  );

  const legendY = titleY + 48;
  drawChip(
    ctx,
    M,
    legendY,
    `${sortedCells.length} ${
      sortedCells.length === 1
        ? "búrková bunka"
        : sortedCells.length >= 2 && sortedCells.length <= 4
          ? "búrkové bunky"
          : "búrkových buniek"
    }`,
    STORM,
  );

  const topY = legendY + 72;
  const bottomY = STORY_H - 136;
  const ROW_H = 30;
  const COLS = 2;
  const rows = Math.ceil(sortedCells.length / COLS);
  const neededListH = 28 + Math.max(1, rows) * ROW_H + 38;
  const listH = Math.max(160, Math.min(bottomY - topY - 380 - 14, neededListH + 24));
  const listY = bottomY - listH;
  const mapH = Math.max(380, Math.min(620, listY - 14 - topY));
  const mapY = topY + Math.max(0, Math.round((listY - 14 - topY - mapH) / 2));
  const mapBox = { x: M, y: mapY, w: W - M * 2, h: mapH };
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

    const [lx, ly] = project(cell.center[1], cell.center[0]);
    ctx.fillStyle = PALETTE.bg;
    ctx.beginPath();
    ctx.arc(lx, ly, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fde68a";
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(idx + 1), lx, ly + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  });

  for (const s of strikes) {
    const [px, py] = project(s.lon, s.lat);
    ctx.beginPath();
    ctx.arc(px, py, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
  }

  finishMap(ctx);
  drawGlassPanel(ctx, M, listY, W - M * 2, listH, 16);
  drawSectionTitle(ctx, "Búrkové bunky", M + 24, listY + 24);

  const startY = listY + 24 + 28;
  const limit = listY + listH - 14;
  if (!sortedCells.length) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 21px ${FONT}`;
    ctx.fillText("Momentálne bez búrkových buniek.", M + 24, startY);
  } else {
    const available = Math.max(40, limit - startY);
    const rowH = Math.max(16, Math.min(ROW_H, Math.floor(available / Math.max(1, rows))));
    const fontSize = Math.max(12, Math.min(20, rowH - 8));
    const colW = (W - M * 2 - 48) / COLS;
    sortedCells.forEach((cell, i) => {
      const col = Math.floor(i / rows);
      const row = i % rows;
      const x = M + 24 + col * colW;
      const y = startY + row * rowH;
      ctx.fillStyle = STORM;
      ctx.beginPath();
      ctx.arc(x + 6, y - fontSize * 0.32, Math.max(4, fontSize * 0.26), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `500 ${fontSize}px ${FONT}`;
      const dir = cell.bearing != null ? `→ ${compassLabel(cell.bearing)}` : "→ ?";
      const text = `${i + 1}. ${cell.label ?? "neurčená oblasť"} · ${cell.count} výb. ${dir}`;
      ctx.fillText(ellipsize(ctx, text, colW - 32), x + 22, y);
    });
  }

  drawStoryFooter(ctx, "Dáta: Blitzortung.org");
  return canvasToResult(canvas);
}
