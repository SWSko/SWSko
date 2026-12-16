import { finishMap } from "@/lib/export-view";
import { drawHeatOverlay, getExportOptions, getHeatMode } from "@/lib/heat";
import { PALETTE, drawBaseMap, drawStatCard, type ReportImageResult } from "@/lib/report-image";
import { PRECIP_BANDS, type PrecipBand } from "@/lib/precip-bands";
import { precipRangeLabel } from "./precip-range";
import {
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
import {
  drawPrecipScale,
  drawStationLabels,
  fmtMm,
  periodLabel,
  precipColor,
  type PrecipStation,
  type PrecipExportPeriod,
} from "@/lib/station-precip-image";

/** Instagram Story verzia mapy nameraných zrážok (1080 × 1920). */
export async function renderStationPrecipStoryImage(
  stations: PrecipStation[],
  hours: number,
  bands: PrecipBand[] = PRECIP_BANDS,
  period?: PrecipExportPeriod,
): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();

  const wet = stations.filter((s) => s.mm > 0).sort((a, b) => b.mm - a.mm);
  const time = new Date().toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  const date = new Date().toLocaleDateString("sk-SK", { timeZone: "Europe/Bratislava" });

  drawStoryHeader(ctx, logo, "Namerané zrážky");

  const titleY = 220;
  drawStoryTitle(
    ctx,
    period ? "Úhrn zrážok za obdobie" : `Úhrn zrážok za ${periodLabel(hours)}`,
    period
      ? precipRangeLabel(period.range)
      : `${wet.length} staníc so zrážkami · stav ${time} · ${date}`,
    wet[0] ? precipColor(wet[0].mm, bands) : PALETTE.accent,
    titleY,
  );

  const cardH = 84;
  const gap = 16;
  const rows = Math.min(3, wet.length);
  const cardsH = rows > 0 ? rows * cardH + (rows - 1) * gap : 0;
  const bottomY = STORY_H - 136;
  const cardsY = bottomY - cardsH;
  const topY = titleY + 60;
  const mapH = Math.max(420, cardsY - 24 - topY - 90);
  const mapY = topY;
  const mapBox = { x: M, y: mapY, w: W - M * 2, h: mapH };

  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);
  const heatOn = getHeatMode("precip");
  const opts = getExportOptions();
  if (heatOn)
    drawHeatOverlay(
      ctx,
      geo,
      project,
      stations.map((s) => ({ lat: s.lat, lon: s.lon, v: s.mm })),
      "precip",
    );
  if (!heatOn || opts.showValues) drawStationLabels(ctx, stations, project, bands);
  finishMap(ctx);
  drawPrecipScale(ctx, M, mapY + mapH + 14, W - M * 2, bands);
  if (period) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = "600 17px system-ui, sans-serif";
    ctx.fillText(period.note, M, mapY + mapH + 68, W - M * 2);
  }

  (opts.showTop ? wet.slice(0, rows) : []).forEach((s, i) => {
    drawStatCard(
      ctx,
      M,
      cardsY + i * (cardH + gap),
      W - M * 2,
      cardH,
      s.name,
      `${fmtMm(s.mm)} mm`,
      precipColor(s.mm, bands),
    );
  });

  drawStoryFooter(ctx, "Dáta: SHMÚ open data");
  return canvasToResult(canvas);
}
