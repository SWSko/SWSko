import { PALETTE, drawBaseMap, type ReportImageResult } from "@/lib/report-image";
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
import { toKmh } from "@/lib/wind-constants";
import type { StationDayGust } from "@/lib/wind-day.functions";
import {
  beaufortColor,
  drawBeaufortBar,
  drawTopCard,
  drawWarnPill,
  isMountainStation,
  stationPlace,
  STRONG_WIND_KMH,
} from "@/lib/wind-hour-common";

const hm = (d: Date) =>
  d.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava" });

/** Instagram Story (1080 × 1920): najvyšší náraz každej stanice za poslednú hodinu. */
export async function renderWindHourStoryImage(stations: StationDayGust[]): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();
  drawStoryHeader(ctx, logo, "Nárazy vetra za poslednú hodinu");

  const sorted = [...stations].sort((a, b) => b.gust - a.gust);
  const top = sorted[0];
  const topKmh = top ? toKmh(top.gust) : 0;
  const now = new Date();
  const titleY = 220;
  drawStoryTitle(
    ctx,
    "Najvyšší náraz za hodinu",
    `${hm(new Date(now.getTime() - 3600_000))}–${hm(now)}${top ? ` · ${topKmh} km/h (${top.name})` : ""}`,
    top ? beaufortColor(topKmh) : PALETTE.accent,
    titleY,
  );
  let mapTop = titleY + 70;
  if (topKmh >= STRONG_WIND_KMH) {
    drawWarnPill(ctx, M, titleY + 62, "⚠ SILNÝ VIETOR", 22);
    mapTop += 50;
  }

  const mapBox = { x: M, y: mapTop, w: W - M * 2, h: 640 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);
  const kept: Array<{ px: number; py: number }> = [];
  for (const s of sorted) {
    if (s.lat == null || s.lon == null) continue;
    const [px, py] = project(s.lon, s.lat);
    if (kept.some((k) => Math.hypot(k.px - px, k.py - py) < 30)) continue;
    kept.push({ px, py });
    const kmh = toKmh(s.gust);
    const color = beaufortColor(kmh);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(kmh), px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  let y = mapBox.y + mapBox.h + 20;
  drawBeaufortBar(ctx, M, y, W - M * 2, 2);
  y += 165;

  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText("TOP 5 mimo horských staníc", M, y);
  y += 22;
  const cardH = 78;
  for (const s of sorted.filter((x) => !isMountainStation(x.name)).slice(0, 5)) {
    drawTopCard(ctx, M, y, W - M * 2, cardH, stationPlace(geo, s.name, s.lon, s.lat), `${toKmh(s.gust)} km/h · ${hm(new Date(s.time))}`, toKmh(s.gust));
    y += cardH + 12;
    if (y > STORY_H - 150 - cardH) break;
  }

  drawStoryFooter(ctx, "Dáta: SHMÚ open data");
  return canvasToResult(canvas);
}
