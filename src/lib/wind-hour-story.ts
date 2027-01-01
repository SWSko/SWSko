import { finishMap } from "@/lib/export-view";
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
import { drawDirArrow } from "@/lib/wind-dir";
import { gustTime, windowLabel, type WindWindow } from "@/lib/wind-window";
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
  d.toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

const dayLabel = (day: string) =>
  new Intl.DateTimeFormat("sk-SK", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${day}T12:00:00Z`));

/**
 * Instagram Story (1080 × 1920) s nárazmi vetra — spoločné vykreslenie
 * pre hodinový prehľad aj denné maximá, s čo najväčším počtom staníc.
 */
async function renderWindStory(
  header: string,
  title: string,
  subtitle: string,
  stations: StationDayGust[],
  time: (iso: string) => string = (iso) => hm(new Date(iso)),
): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();
  drawStoryHeader(ctx, logo, header);

  const sorted = [...stations].sort((a, b) => b.gust - a.gust);
  const top = sorted[0];
  const topKmh = top ? toKmh(top.gust) : 0;
  const titleY = 220;
  drawStoryTitle(
    ctx,
    title,
    top ? `${subtitle} · ${topKmh} km/h (${top.name})` : subtitle,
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
    if (kept.some((k) => Math.hypot(k.px - px, k.py - py) < 25)) continue;
    kept.push({ px, py });
    const kmh = toKmh(s.gust);
    const color = beaufortColor(kmh);
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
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
    ctx.fillText(String(kmh), px, py + 1);
    if (s.windDir != null) drawDirArrow(ctx, px + 14, py - 12, s.windDir, color, 6);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  finishMap(ctx);
  let y = mapBox.y + mapBox.h + 20;
  drawBeaufortBar(ctx, M, y, W - M * 2, 2);
  y += 165;

  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(`TOP 5 mimo horských staníc · ${stations.length} staníc`, M, y);
  y += 22;
  const cardH = 78;
  for (const s of sorted.filter((x) => !isMountainStation(x.name)).slice(0, 5)) {
    drawTopCard(
      ctx,
      M,
      y,
      W - M * 2,
      cardH,
      stationPlace(geo, s.name, s.lon, s.lat),
      `${toKmh(s.gust)} km/h · ${time(s.time)}`,
      toKmh(s.gust),
    );
    y += cardH + 12;
    if (y > STORY_H - 150 - cardH) break;
  }

  drawStoryFooter(ctx, "Dáta: SHMÚ open data");
  return canvasToResult(canvas);
}

/** Instagram Story (1080 × 1920): najvyšší náraz každej stanice za poslednú hodinu. */
export async function renderWindHourStoryImage(
  stations: StationDayGust[],
): Promise<ReportImageResult> {
  const now = new Date();
  return renderWindStory(
    "Nárazy vetra za poslednú hodinu",
    "Najvyšší náraz za hodinu",
    `${hm(new Date(now.getTime() - 3600_000))}–${hm(now)}`,
    stations,
  );
}

/** Instagram Story (1080 × 1920): maximálne nárazy vetra za zvolený deň. */
export async function renderWindDayStoryImage(
  stations: StationDayGust[],
  day: string,
): Promise<ReportImageResult> {
  return renderWindStory(
    "Maximálne nárazy vetra dňa",
    "Najvyšší náraz dňa",
    dayLabel(day),
    stations,
  );
}

/** Instagram Story (1080 × 1920): najvyšší náraz každej stanice za posledných 6, 12 alebo 24 hodín. */
export async function renderWindWindowStoryImage(
  stations: StationDayGust[],
  range: WindWindow,
): Promise<ReportImageResult> {
  return renderWindStory(
    `Nárazy vetra za posledných ${range.hours} hodín`,
    `Najvyšší náraz za ${range.hours} hodín`,
    windowLabel(range),
    stations,
    (iso) => gustTime(iso, range),
  );
}
