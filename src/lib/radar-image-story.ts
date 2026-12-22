import { finishMap, getZoomView } from "@/lib/export-view";
import type { FeatureCollection } from "geojson";
import { drawChip, type ReportImageResult } from "@/lib/report-image";
import { drawDbzScale } from "@/lib/dbz-scale";
import {
  drawMercatorImage,
  drawRegionMap,
  drawSkMap,
  SHMU_BOUNDS,
  loadLatestRadarFrame,
  loadRegionBorders,
  type Drawable,
  type RadarArea,
} from "@/lib/radar-image";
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

const ACCENT = "#38bdf8";

/** Instagram Story verzia radarového snímku (1080 × 1920) – mapa vyplní výšku príbehu. */
export async function renderRadarStoryImage(
  area: RadarArea = "sk",
  product: "cappi2km" | "zmax" = "cappi2km",
): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const [{ logo, geo }, frame, borders] = await Promise.all([
    loadStoryAssets(),
    loadLatestRadarFrame(undefined, product),
    area === "region" ? loadRegionBorders() : Promise.resolve(null),
  ]);

  const time = new Date(frame.time ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  drawStoryHeader(
    ctx,
    logo,
    area === "region" ? "Radar zrážok – Slovensko a okolie" : "Radar zrážok nad Slovenskom",
  );
  const titleY = 220;
  drawStoryTitle(ctx, "Radarový snímok", `Snímok o ${time}`, ACCENT, titleY);

  // odspodu: pätička → stupnica dBZ → štítok → mapa vyplní zvyšok
  const scaleY = STORY_H - 116 - 30 - 112;
  const chipY = scaleY - 44 - 30;
  const top = titleY + 60;
  const bottom = chipY - 24;
  const image = (frame.image as Drawable | null | undefined) ?? null;
  if (area === "region") {
    // na výšku celý rozsah radaru, na šírku Slovensko s blízkym okolím
    const { north, south } = SHMU_BOUNDS;
    const bounds = { north, south, west: 16.2, east: 23.2 };
    const kx = Math.cos((((north + south) / 2) * Math.PI) / 180);
    const w = W - M * 2;
    const h = getZoomView()
      ? Math.round(w * 0.72)
      : Math.round((w * (north - south)) / ((bounds.east - bounds.west) * kx));
    const mapBox = {
      x: M,
      y: top + Math.round((bottom - top - Math.min(h, bottom - top)) / 2),
      w,
      h: Math.min(h, bottom - top),
    };
    drawRegionMap(
      ctx,
      mapBox,
      geo as FeatureCollection,
      borders,
      image
        ? (project) => {
            ctx.globalAlpha = 0.9;
            ctx.imageSmoothingEnabled = true;
            drawMercatorImage(ctx, image, project);
            ctx.globalAlpha = 1;
          }
        : null,
      bounds,
    );
  } else {
    const w = W - M * 2;
    if (getZoomView()) {
      // priblížený výrez zo stránky
      await drawSkMap(ctx, { x: M, y: top, w, h: bottom - top }, geo, image);
    } else {
      // celý rozsah radaru na výšku, na šírku Slovensko s okrajom → bez prázdnych pásov
      const { north, south } = SHMU_BOUNDS;
      const half = 3.1;
      const view = { north, south, west: 19.7 - half, east: 19.7 + half };
      const kx = Math.cos((((north + south) / 2) * Math.PI) / 180);
      const h = Math.min(bottom - top, Math.round((w * (north - south)) / (2 * half * kx)));
      const y = top + Math.round((bottom - top - h) / 2);
      await drawSkMap(ctx, { x: M, y, w, h }, geo, image, view);
    }
  }
  finishMap(ctx);

  drawChip(
    ctx,
    M,
    chipY,
    `Radar SHMÚ · ${product === "zmax" ? "maximum" : "CAPPI 2 km"} · ${time}`,
    ACCENT,
  );
  drawDbzScale(ctx, M, scaleY, W - M * 2);
  drawStoryFooter(ctx, "Dáta: SHMÚ · RainViewer");
  return canvasToResult(canvas);
}
