import { finishMap } from "@/lib/export-view";
import { drawAreaHeatMap } from "@/lib/area-map-image";
import type { MapArea } from "@/lib/map-area";
import { drawHeatLegend, getExportOptions, getHeatMode } from "@/lib/heat";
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
import { tempColor } from "@/lib/temperature-image";
import type { StationReading } from "@/lib/station-types";
import type { DailyExtremes } from "@/lib/observations.functions";

/** Instagram Story verzia teplotnej mapy (1080 × 1920). */
export async function renderTemperatureStoryImage(
  stations: StationReading[],
  extremes: DailyExtremes | null,
  area: MapArea = "sk",
  /** stanice susedných krajín – len popisky na mape (súhrn ostáva za SR) */
  neighbors: StationReading[] = [],
): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();

  drawStoryHeader(ctx, logo, "Teplota vzduchu");

  const withCoords = stations.filter(
    (s) => typeof s.lat === "number" && typeof s.lon === "number" && Number.isFinite(s.temp),
  );
  const sorted = [...withCoords].sort((a, b) => b.temp - a.temp);
  const hottest = sorted[0];
  const coldest = sorted[sorted.length - 1];
  const time = new Date(stations[0]?.obsTime ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  const date = new Date().toLocaleDateString("sk-SK", { timeZone: "Europe/Bratislava" });

  const titleY = 220;
  drawStoryTitle(
    ctx,
    area === "region" ? "Teplota na Slovensku a v okolí" : "Teplota vzduchu na Slovensku",
    `${withCoords.length} staníc · meranie ${time} · ${date}`,
    hottest ? tempColor(hottest.temp) : PALETTE.accent,
    titleY,
  );

  const cardH = 84;
  const gap = 16;
  const rowsOfCards = extremes?.max || extremes?.min ? 2 : 1;
  const cardsH = rowsOfCards * cardH + (rowsOfCards - 1) * gap;
  const heatOn = getHeatMode("temp");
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
          kind: "temp",
          points: [...withCoords, ...(area === "region" ? neighbors : [])]
            .filter((s) => typeof s.lat === "number" && typeof s.lon === "number")
            .map((s) => ({ lat: s.lat as number, lon: s.lon as number, v: s.temp })),
        }
      : null,
  );
  const opts = getExportOptions();

  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)].temp : 15;
  const rest = withCoords
    .filter((s) => s !== hottest && s !== coldest)
    .sort((a, b) => Math.abs(b.temp - median) - Math.abs(a.temp - median) || b.temp - a.temp);
  const priority = [hottest, coldest, ...rest, ...(area === "region" ? neighbors : [])].filter(
    Boolean,
  ) as StationReading[];
  const placed: Array<{ x: number; y: number }> = [];

  for (const s of !heatOn || opts.showValues ? priority : []) {
    const [px, py] = project(s.lon as number, s.lat as number);
    if (placed.some((p) => Math.abs(p.x - px) < 48 && Math.abs(p.y - py) < 20)) continue;
    placed.push({ x: px, y: py });

    const color = tempColor(s.temp);
    const label = `${s.temp.toFixed(1)}°`;
    ctx.font = `800 17px ${FONT}`;
    const bw = ctx.measureText(label).width + 16;
    const bh = 25;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 14);
    ctx.fillStyle = "rgba(7,11,20,0.82)";
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(px - bw / 2, py - bh / 2, bw, bh, 14);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px, py + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  finishMap(ctx);
  const cardW = (W - M * 2 - gap) / 2;
  if (opts.showTop && hottest) {
    drawStatCard(
      ctx,
      M,
      cardsY,
      cardW,
      cardH,
      `Najteplejšie teraz · ${hottest.name}`,
      `${hottest.temp.toFixed(1)} °C`,
      tempColor(hottest.temp),
    );
  }
  if (opts.showTop && coldest && coldest !== hottest) {
    drawStatCard(
      ctx,
      M + cardW + gap,
      cardsY,
      cardW,
      cardH,
      `Najchladnejšie teraz · ${coldest.name}`,
      `${coldest.temp.toFixed(1)} °C`,
      tempColor(coldest.temp),
    );
  }

  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("sk-SK", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Bratislava",
    });
  const row2 = cardsY + cardH + gap;
  if (opts.showTop && extremes?.max) {
    drawStatCard(
      ctx,
      M,
      row2,
      cardW,
      cardH,
      `Denné maximum · ${extremes.max.name} · ${fmtTime(extremes.max.time)}`,
      `${extremes.max.temp.toFixed(1)} °C`,
      tempColor(extremes.max.temp),
    );
  }
  if (opts.showTop && extremes?.min) {
    drawStatCard(
      ctx,
      M + cardW + gap,
      row2,
      cardW,
      cardH,
      `Denné minimum · ${extremes.min.name} · ${fmtTime(extremes.min.time)}`,
      `${extremes.min.temp.toFixed(1)} °C`,
      tempColor(extremes.min.temp),
    );
  }

  if (heatOn)
    drawHeatLegend(
      ctx,
      "temp",
      M,
      opts.showTop ? cardsY + cardsH + 30 : cardsY,
      W - M * 2,
      "°C",
      PALETTE.muted,
    );

  drawStoryFooter(
    ctx,
    area === "region" ? "Dáta: SHMÚ, ČHMÚ, GeoSphere, IMGW, HungaroMet" : "Dáta: SHMÚ open data",
  );
  return canvasToResult(canvas);
}
