import { finishMap } from "@/lib/export-view";
import { drawAreaHeatMap } from "@/lib/area-map-image";
import type { MapArea } from "@/lib/map-area";
import { drawHeatLegend, drawValueLabels, getExportOptions, getHeatMode } from "@/lib/heat";
import { PALETTE, drawStatCard, type ReportImageResult } from "@/lib/report-image";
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
import { WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import type { WindGust } from "@/lib/wind.functions";

/** Instagram Story verzia mapy vetra (1080 × 1920). */
export async function renderWindStoryImage(
  gusts: WindGust[],
  /** Všetky stanice (živé merania) pre plochu; popisky ostávajú zo `gusts`. */
  all?: { lat: number; lon: number; gust: number; name?: string; measuredAt?: string }[],
  area: MapArea = "sk",
): Promise<ReportImageResult> {
  const heatOn = getHeatMode("wind");
  const opts = getExportOptions();
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();

  drawStoryHeader(ctx, logo, "Namerané nárazy vetra");

  // V režime plochy hlavička aj karty zo všetkých staníc.
  const sorted = [...(heatOn && all?.length ? all : gusts)].sort((a, b) => b.gust - a.gust);
  const strongest = sorted[0];
  const strongestLevel = strongest ? windLevel(strongest.gust) : "none";
  const strongestColor =
    strongestLevel === "none" ? PALETTE.accent : WIND_LEVEL_COLOR[strongestLevel];

  const titleY = 220;
  drawStoryTitle(
    ctx,
    gusts.length ? "Silný vietor" : heatOn ? "Nárazy vetra" : "Bez silného vetra",
    strongest
      ? `Najsilnejší náraz ${toKmh(strongest.gust)} km/h · ${strongest.name ?? ""}`
      : "Za poslednú hodinu bez výrazných nárazov",
    strongestColor,
    titleY,
  );

  const list = sorted.slice(0, heatOn ? 5 : 8);
  const cardH = 68;
  const gap = 14;
  const rows = Math.ceil(Math.max(list.length, 1) / 2);
  const cardsH = 34 + rows * cardH + (rows - 1) * gap;
  // miesto na legendu nad pätičkou, inak sa prekryje s kontaktmi
  const bottomY = STORY_H - 136 - (heatOn ? 72 : 0);
  const cardsY = bottomY - cardsH;
  const topY = titleY + 60;
  const mapH = Math.max(420, Math.min(720, cardsY - 24 - topY));
  const mapY = topY + Math.max(0, Math.round((cardsY - 24 - topY - mapH) / 2));
  const mapBox = { x: M, y: mapY, w: W - M * 2, h: mapH };
  const project = await drawAreaHeatMap(
    ctx,
    geo,
    mapBox,
    area,
    heatOn
      ? {
          kind: "wind",
          points: (all ?? gusts).map((g) => ({ lat: g.lat, lon: g.lon, v: toKmh(g.gust) })),
        }
      : null,
  );

  if (heatOn && opts.showValues) {
    drawValueLabels(
      ctx,
      project,
      (all ?? gusts).map((g) => ({
        lat: g.lat,
        lon: g.lon,
        v: toKmh(g.gust),
        text: String(toKmh(g.gust)),
      })),
      "wind",
    );
  }
  for (const g of heatOn ? [] : gusts) {
    const level = windLevel(g.gust);
    if (level === "none") continue;
    const color = WIND_LEVEL_COLOR[level];
    const [px, py] = project(g.lon, g.lat);
    const r = 10 + Math.min(18, (g.gust - 12) * 1.4);

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(toKmh(g.gust)), px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  finishMap(ctx);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 22px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(
    heatOn
      ? "Top 5 staníc s najsilnejším nárazom"
      : gusts.length
        ? `${gusts.length} staníc s nárazmi nad 54 km/h za poslednú hodinu`
        : "Za poslednú hodinu bez výrazných nárazov vetra",
    M,
    cardsY + 22,
  );

  const cardW = (W - M * 2 - gap) / 2;
  (opts.showTop || !heatOn ? list : []).forEach((g, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const level = windLevel(g.gust);
    const color = level === "none" ? PALETTE.muted : WIND_LEVEL_COLOR[level];
    const t = new Date(g.measuredAt ?? "");
    const stamp = Number.isNaN(t.getTime())
      ? ""
      : ` · ${t.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" })}`;
    drawStatCard(
      ctx,
      M + col * (cardW + gap),
      cardsY + 34 + row * (cardH + gap),
      cardW,
      cardH,
      g.name ?? "",
      `${toKmh(g.gust)} km/h${stamp}`,
      color,
    );
  });

  if (heatOn) {
    drawHeatLegend(
      ctx,
      "wind",
      M,
      opts.showTop ? cardsY + cardsH + 30 : cardsY,
      W - M * 2,
      "km/h",
      PALETTE.muted,
    );
  }

  drawStoryFooter(
    ctx,
    area === "region" ? "Dáta: SHMÚ, ČHMÚ, GeoSphere, HungaroMet" : "Dáta: SHMÚ open data",
  );
  return canvasToResult(canvas);
}
