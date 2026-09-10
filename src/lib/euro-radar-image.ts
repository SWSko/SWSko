import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawChip,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  type ImageRenderEnvironment,
  type ReportImageResult,
} from "@/lib/report-image";
import { drawDbzScale } from "@/lib/dbz-scale";
import { OPERA_VIEW_BOUNDS } from "@/lib/euro-radar-bounds";

const W = 1200;
const ACCENT = "#38bdf8";

/** Načíta najnovší celoeurópsky snímok OPERA v ekvidištantnej projekcii. */
async function loadLatestOperaFrame(environment?: ImageRenderEnvironment): Promise<{
  image: HTMLImageElement | null;
  time: number | null;
}> {
  try {
    const res = await (environment?.fetch("/api/public/radar/opera/frames") ??
      fetch("/api/public/radar/opera/frames"));
    const data = (await res.json()) as { frames?: { file: string; time: string }[] };
    const frame = (data.frames ?? []).at(-1);
    if (!frame) return { image: null, time: null };
    const image = await loadImage(
      `/api/public/radar/opera/image?p=eq&f=${encodeURIComponent(frame.file)}`,
      environment,
    );
    return { image, time: image ? new Date(frame.time).getTime() : null };
  } catch {
    return { image: null, time: null };
  }
}

/** Názov súboru pre stiahnutú grafiku. */
export function euroRadarImageFilename(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `sws-radar-europa-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`;
}

/** Zdieľateľná PNG grafika s najaktuálnejším celoeurópskym radarovým snímkom. */
export async function renderEuroRadarImage(
  environment?: ImageRenderEnvironment,
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas(environment);
  await drawAtmosphericBackground(ctx, environment);

  const [logo, geo, frame] = await Promise.all([
    loadImage(logoAsset.url, environment),
    (
      environment?.fetch("/data/europe-countries.geojson") ??
      fetch("/data/europe-countries.geojson")
    ).then((r) => r.json() as Promise<FeatureCollection>),
    loadLatestOperaFrame(environment),
  ]);

  const time = new Date(frame.time ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  drawHeader(ctx, logo, "Radar zrážok nad Európou");
  drawTitle(ctx, "Radarový snímok", `Snímok o ${time}`, ACCENT);

  const mapBox = { x: 48, y: 196, w: W - 96, h: 700 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  if (frame.image) {
    const [x0, y0] = project(OPERA_VIEW_BOUNDS.west, OPERA_VIEW_BOUNDS.north);
    const [x1, y1] = project(OPERA_VIEW_BOUNDS.east, OPERA_VIEW_BOUNDS.south);
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
    ctx.clip();
    ctx.globalAlpha = 0.85;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(frame.image, x0, y0, x1 - x0, y1 - y0);
    ctx.restore();
  }

  const y = mapBox.y + mapBox.h + 18;
  drawChip(ctx, 48, y, `Radar OPERA · ${time}`, ACCENT);
  drawDbzScale(ctx, 48, y + 76, W - 96);
  drawFooter(ctx, "Dáta: EUMETNET OPERA / MeteoGate (CC BY 4.0)");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { blob, dataUrl: canvas.toDataURL("image/png") };
}
