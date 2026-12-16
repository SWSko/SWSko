import { finishMap } from "@/lib/export-view";
import {
  PALETTE,
  drawBaseMap,
  drawGlassPanel,
  roundRect,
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
  loadStoryAssets,
  storyBackground,
} from "@/lib/story-image";
import { tempColor } from "@/lib/temperature-image";
import type { RenderTempWindowInput } from "@/lib/temp-window-image";
import type { WindowStation } from "@/lib/temp-window.functions";

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
    timeZone: "Europe/Bratislava",
  });

function drawHeroCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  station: WindowStation,
) {
  const color = tempColor(station.temp);
  drawGlassPanel(ctx, x, y, w, h, 18, { accent: color });
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  ctx.font = `800 14px ${FONT}`;
  ctx.letterSpacing = "1.5px";
  ctx.fillText(label.toUpperCase(), x + 26, y + 34);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 54px ${FONT}`;
  ctx.fillText(`${station.temp.toFixed(1)} °C`, x + 26, y + 90);
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(station.name, x + 26, y + 122);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(`o ${fmtTime(station.time)}`, x + 26, y + 146);
}

/** Instagram Story verzia nočných miním / denných maxím (1080 × 1920). */
export async function renderTempWindowStoryImage(
  data: RenderTempWindowInput,
): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();

  const night = data.mode === "night";
  drawStoryHeader(
    ctx,
    logo,
    data.header ?? (night ? "Teplota vzduchu v noci" : "Teplota vzduchu cez deň"),
  );

  const sorted = [...data.stations].sort((a, b) => b.temp - a.temp);
  const warmest = sorted[0];
  const coldest = sorted[sorted.length - 1];
  const accent = night ? "#38bdf8" : "#fb923c";

  const titleY = 220;
  drawStoryTitle(
    ctx,
    data.title ?? (night ? "Nočné minimá" : "Denné maximá"),
    `${fmtDate(data.from)} ${fmtTime(data.from)} – ${fmtDate(data.to)} ${fmtTime(data.to)} · ${data.stations.length} staníc`,
    accent,
    titleY,
  );

  const cardH = 172;
  const gap = 20;
  const bottomY = STORY_H - 136;
  const cardsY = bottomY - cardH;
  const topY = titleY + 60;
  const mapH = Math.max(460, Math.min(760, cardsY - 24 - topY));
  const mapY = topY + Math.max(0, Math.round((cardsY - 24 - topY - mapH) / 2));
  const mapBox = { x: M, y: mapY, w: W - M * 2, h: mapH };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land, { glow: () => null });

  const placed: Array<{ x: number; y: number }> = [];
  for (const s of data.stations) {
    if (s.lat == null || s.lon == null) continue;
    const [px, py] = project(s.lon, s.lat);
    if (placed.some((p) => Math.abs(p.x - px) < 50 && Math.abs(p.y - py) < 22)) continue;
    placed.push({ x: px, y: py });

    const label = `${s.temp.toFixed(1)}°`;
    ctx.font = `800 16px ${FONT}`;
    const bw = ctx.measureText(label).width + 14;
    const bh = 23;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 8;
    roundRect(ctx, px - bw / 2, py - bh / 2, bw, bh, 12);
    ctx.fillStyle = "rgba(7,11,20,0.8)";
    ctx.fill();
    ctx.restore();
    roundRect(ctx, px - bw / 2, py - bh / 2, bw, bh, 12);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = tempColor(s.temp);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  finishMap(ctx);
  const cardW = (W - M * 2 - gap) / 2;
  if (coldest) {
    drawHeroCard(
      ctx,
      M,
      cardsY,
      cardW,
      cardH,
      data.coldestLabel ?? (night ? "Najchladnejšie v noci" : "Najnižšie denné maximum"),
      coldest,
    );
  }
  if (warmest && warmest !== coldest) {
    drawHeroCard(
      ctx,
      M + cardW + gap,
      cardsY,
      cardW,
      cardH,
      data.warmestLabel ?? (night ? "Najteplejšie v noci" : "Najvyššia denná teplota"),
      warmest,
    );
  }

  drawStoryFooter(ctx, "Dáta: SHMÚ open data");
  return canvasToResult(canvas);
}
