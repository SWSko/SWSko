import { PALETTE, drawBaseMap, type ReportImageResult } from "@/lib/report-image";
import { drawHeatOverlay, getHeatMode } from "@/lib/heat";
import { SNOW_WINDOW_HOURS, snowColor } from "@/lib/snow";
import {
  drawSnowCard,
  drawSnowScale,
  normalizeName,
  snowPlace,
  type SnowImagePoint,
} from "@/lib/snow-image-common";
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

/**
 * Instagram Story (1080 × 1920) s nahlásenou výškou snehovej pokrývky —
 * rovnaký obsah ako Facebook grafika, len na výšku.
 */
export async function renderSnowStoryImage(points: SnowImagePoint[]): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();
  drawStoryHeader(ctx, logo, "Snehová pokrývka");

  const sorted = [...points].sort((a, b) => b.depth - a.depth);
  const top = sorted[0];

  const titleY = 220;
  drawStoryTitle(
    ctx,
    "Snehová pokrývka",
    `${points.length} ${points.length === 1 ? "hlásenie" : points.length < 5 ? "hlásenia" : "hlásení"} za posledných ${SNOW_WINDOW_HOURS} h${
      top ? ` · najviac ${top.depth} cm (${top.lokalita})` : ""
    }`,
    top ? snowColor(top.depth) : PALETTE.accent,
    titleY,
  );

  const mapBox = { x: M, y: titleY + 70, w: W - M * 2, h: 620 };
  const maxByOkres = new Map<string, number>();
  for (const p of points) {
    const okres = (p.okres ?? "").trim();
    if (!okres) continue;
    const key = normalizeName(okres);
    maxByOkres.set(key, Math.max(maxByOkres.get(key) ?? 0, p.depth));
  }
  const project = await drawBaseMap(ctx, geo, mapBox, (name) => {
    const max = maxByOkres.get(normalizeName(name));
    return max == null ? PALETTE.land : snowColor(max);
  });

  if (getHeatMode("snow")) {
    drawHeatOverlay(
      ctx,
      geo,
      project,
      points.map((p) => ({ lat: p.lat, lon: p.lon, v: p.depth })),
      "snow",
    );
  }

  const kept: Array<{ px: number; py: number }> = [];
  for (const p of sorted) {
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    const [px, py] = project(p.lon, p.lat);
    if (kept.some((k) => Math.hypot(k.px - px, k.py - py) < 24)) continue;
    kept.push({ px, py });
    const color = snowColor(p.depth);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(p.depth), px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  let y = mapBox.y + mapBox.h + 18;
  const scaleH = drawSnowScale(ctx, M, y, W - M * 2, 2);
  y += scaleH + 26;

  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(`TOP 5 miest · ${points.length} hlásení`, M, y);
  y += 22;

  const cardH = 78;
  for (const p of sorted.slice(0, 5)) {
    if (y > STORY_H - 150 - cardH) break;
    drawSnowCard(ctx, M, y, W - M * 2, cardH, snowPlace(p), `${p.depth} cm`, snowColor(p.depth));
    y += cardH + 12;
  }

  drawStoryFooter(ctx, "Dáta: hlásenia ľudí cez SWS");
  return canvasToResult(canvas);
}
