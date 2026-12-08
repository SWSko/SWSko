import { finishMap } from "@/lib/export-view";
import { PALETTE, drawBaseMap, type ReportImageResult } from "@/lib/report-image";
import { drawHeatOverlay, getHeatMode } from "@/lib/heat";
import { snowColor } from "@/lib/snow";
import {
  districtSnow,
  drawSnowCard,
  drawSnowScale,
  normalizeName,
  snowPlace,
  snowHeatPoints,
  snowImageDataLine,
  snowImageEmptyText,
  snowImageSubtitle,
  snowImageTopLabel,
  withDistricts,
  type SnowImagePoint,
  type SnowImageSource,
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
 * Instagram Story (1080 × 1920) s výškou snehovej pokrývky — rovnaký obsah ako
 * Facebook grafika, len na výšku. Zdroj je hlásenie ľudí alebo meranie stanice SHMÚ.
 */
export async function renderSnowStoryImage(
  points: SnowImagePoint[],
  source: SnowImageSource = "people",
): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();
  drawStoryHeader(ctx, logo, "Snehová pokrývka");

  // Stanice SHMÚ nemajú okres — doplníme ho zo skutočných hraníc okresov.
  const pts = withDistricts(points, geo);
  const sorted = [...pts].sort((a, b) => b.depth - a.depth);
  const top = sorted[0];

  const titleY = 220;
  drawStoryTitle(
    ctx,
    "Snehová pokrývka",
    snowImageSubtitle(source, pts.length, top),
    top ? snowColor(top.depth) : PALETTE.accent,
    titleY,
  );

  const mapBox = { x: M, y: titleY + 70, w: W - M * 2, h: 620 };
  const maxByOkres = new Map(districtSnow(pts).map((d) => [normalizeName(d.okres), d.max]));
  const project = await drawBaseMap(ctx, geo, mapBox, (name) => {
    const max = maxByOkres.get(normalizeName(name));
    return max == null ? PALETTE.land : snowColor(max);
  });

  if (getHeatMode("snow")) {
    drawHeatOverlay(
      ctx,
      geo,
      project,
      snowHeatPoints(pts),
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

  finishMap(ctx);
  let y = mapBox.y + mapBox.h + 18;
  const scaleH = drawSnowScale(ctx, M, y, W - M * 2, 2);
  y += scaleH + 26;

  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(
    pts.length ? snowImageTopLabel(source, pts.length, kept.length) : snowImageEmptyText(source),
    M,
    y,
  );
  y += 22;

  const cardH = 78;
  for (const p of sorted.slice(0, 5)) {
    if (y > STORY_H - 150 - cardH) break;
    drawSnowCard(ctx, M, y, W - M * 2, cardH, snowPlace(p), `${p.depth} cm`, snowColor(p.depth));
    y += cardH + 12;
  }

  drawStoryFooter(ctx, snowImageDataLine(source));
  return canvasToResult(canvas);
}
