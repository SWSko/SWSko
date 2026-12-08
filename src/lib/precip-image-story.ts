import { finishMap } from "@/lib/export-view";
import {
  PALETTE,
  drawBaseMap,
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
import { PRECIP_LEVELS } from "@/lib/precip-field";
import { PRECIP_COUNTRY, type PrecipImageInput } from "@/lib/precip-image";

const ACCENT = "#38bdf8";

/** Instagram Story verzia mapy zrážok (1080 × 1920). */
export async function renderPrecipStoryImage({
  cells,
  okresy,
  frameTime,
  country = "SK",
}: PrecipImageInput): Promise<ReportImageResult> {
  const conf = PRECIP_COUNTRY[country];
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets(conf.geo);

  const time = new Date(frameTime).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: conf.tz,
  });

  drawStoryHeader(ctx, logo, `Zrážky ${conf.over}`);
  const titleY = 220;
  drawStoryTitle(
    ctx,
    cells.length ? "Kde práve prší" : "Bez zrážok",
    `Radarový snímok o ${time} · ${okresy.length} zasiahnutých okresov`,
    ACCENT,
    titleY,
  );

  const legendY = titleY + 48;
  drawChip(
    ctx,
    M,
    legendY,
    cells.length
      ? `${okresy.length} ${okresy.length === 1 ? "okres so zrážkami" : "okresov so zrážkami"}`
      : `Bez zrážok ${conf.over}`,
    ACCENT,
  );

  const topY = legendY + 72;
  const bottomY = STORY_H - 136;
  const COLS = 2;
  const ROW_H = 30;
  const rows = Math.ceil(cells.length / COLS);
  const neededListH = 28 + Math.max(1, rows) * ROW_H + 38;
  const listH = Math.max(160, Math.min(bottomY - topY - 380 - 14, neededListH + 24));
  const listY = bottomY - listH;
  const mapH = Math.max(380, Math.min(620, listY - 14 - topY));
  const mapY = topY + Math.max(0, Math.round((listY - 14 - topY - mapH) / 2));
  const mapBox = { x: M, y: mapY, w: W - M * 2, h: mapH };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  const drawPoints = (
    points: [number, number][],
    deg: { lat: number; lon: number },
    color: string,
    alpha: number,
  ) => {
    if (!points.length) return;
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    for (const [lat, lon] of points) {
      const [x0, y0] = project(lon - deg.lon / 2, lat + deg.lat / 2);
      const [x1, y1] = project(lon + deg.lon / 2, lat - deg.lat / 2);
      ctx.fillRect(x0, y0, Math.max(1.2, x1 - x0), Math.max(1.2, y1 - y0));
    }
    ctx.globalAlpha = 1;
  };

  for (const cell of cells) {
    drawPoints(cell.points, cell.cellDeg, PRECIP_LEVELS[1].color, 0.55);
    drawPoints(cell.corePoints, cell.cellDeg, PRECIP_LEVELS[2].color, 0.8);
  }

  finishMap(ctx);
  drawGlassPanel(ctx, M, listY, W - M * 2, listH, 16);
  drawSectionTitle(ctx, "Oblasti zrážok", M + 24, listY + 24);

  const startY = listY + 24 + 28;
  const limit = listY + listH - 14;
  if (!cells.length) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 21px ${FONT}`;
    ctx.fillText(`Radar momentálne ${conf.over} nezaznamenáva zrážky.`, M + 24, startY);
  } else {
    const available = Math.max(40, limit - startY);
    const rowH = Math.max(16, Math.min(ROW_H, Math.floor(available / Math.max(1, rows))));
    const fontSize = Math.max(12, Math.min(20, rowH - 8));
    const colW = (W - M * 2 - 48) / COLS;
    cells.forEach((cell, i) => {
      const col = Math.floor(i / rows);
      const row = i % rows;
      const x = M + 24 + col * colW;
      const y = startY + row * rowH;
      ctx.fillStyle = PRECIP_LEVELS[cell.maxLevel].color;
      ctx.beginPath();
      ctx.arc(x + 6, y - fontSize * 0.32, Math.max(4, fontSize * 0.26), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `500 ${fontSize}px ${FONT}`;
      const dir =
        cell.bearing != null ? `postupuje na ${compassLabel(cell.bearing)}` : "smer neurčený";
      const text = `${cell.label} · ${PRECIP_LEVELS[cell.maxLevel].label} · ${dir}`;
      ctx.fillText(ellipsize(ctx, text, colW - 32), x + 22, y);
    });
  }

  drawStoryFooter(ctx, conf.source);
  return canvasToResult(canvas);
}
