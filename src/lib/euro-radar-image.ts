import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawChip,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  roundRect,
  type ImageRenderEnvironment,
  type ReportImageResult,
} from "@/lib/report-image";
import { drawDbzScale } from "@/lib/dbz-scale";
import { pressureImageUrl } from "@/lib/dwd-pressure";
import { OPERA_VIEW_BOUNDS } from "@/lib/euro-radar-bounds";

const W = 1200;
const ACCENT = "#38bdf8";

export type EuroMapImageOptions = {
  radar: boolean;
  radarFrame: { file: string; time: string } | null;
  /** čas platnosti izobar DWD (ISO) alebo null, keď je tlak vypnutý */
  pressureTime: string | null;
};

export type ViewBounds = { south: number; west: number; north: number; east: number };

/** Predvolený výrez, keď mapa ešte nepozná svoj pohľad. */
const DEFAULT_VIEW: ViewBounds = { south: 36, west: -13, north: 69, east: 34 };

const mercX = (lon: number) => (lon + 180) / 360;
const mercY = (lat: number) => {
  const clamped = Math.max(-85, Math.min(85, lat));
  return (1 - Math.log(Math.tan(Math.PI / 4 + (clamped * Math.PI) / 360)) / Math.PI) / 2;
};

/** Načíta najnovší celoeurópsky snímok OPERA v mercatorovej projekcii. */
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
      `/api/public/radar/opera/image?c=2&f=${encodeURIComponent(frame.file)}`,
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

type Box = { x: number; y: number; w: number; h: number };

/** Vykreslí mapové dlaždice pokrývajúce zadaný výrez (mercator, „cover“ režim). */
async function drawTileBasemap(
  ctx: CanvasRenderingContext2D,
  box: Box,
  view: ViewBounds,
  layer: "base" | "ref" | "sat",
  scale: number,
  originX: number,
  originY: number,
  environment?: ImageRenderEnvironment,
) {
  void view;
  const z = Math.max(2, Math.min(15, Math.round(Math.log2(scale / 256))));
  const n = 2 ** z;
  const tilePx = scale / n;
  const x0 = Math.floor(originX / tilePx);
  const x1 = Math.floor((originX + box.w) / tilePx);
  const y0 = Math.floor(originY / tilePx);
  const y1 = Math.floor((originY + box.h) / tilePx);

  const jobs: Promise<void>[] = [];
  for (let tx = x0; tx <= x1; tx++) {
    for (let ty = y0; ty <= y1; ty++) {
      if (ty < 0 || ty >= n) continue;
      const wrapped = ((tx % n) + n) % n;
      const dx = box.x + tx * tilePx - originX;
      const dy = box.y + ty * tilePx - originY;
      jobs.push(
        loadImage(
          `/api/public/tiles/basemap?l=${layer}&z=${z}&x=${wrapped}&y=${ty}`,
          environment,
        ).then((img) => {
          if (!img) return;
          // Podklad OSM vykresľujeme tmavým filtrom, rovnako ako v živej mape.
          if (layer === "base") {
            try {
              ctx.filter =
                "invert(1) hue-rotate(180deg) brightness(0.95) contrast(0.9) saturate(0.5)";
              ctx.drawImage(img, dx, dy, tilePx + 1, tilePx + 1);
              ctx.filter = "none";
              return;
            } catch {
              ctx.filter = "none";
            }
          }
          ctx.drawImage(img, dx, dy, tilePx + 1, tilePx + 1);
        }),
      );
    }
  }
  await Promise.all(jobs);
}

/**
 * Zdieľateľná PNG grafika radarového snímku pre práve zobrazený výrez mapy.
 * Podkladom sú reálne mapové dlaždice s hranicami štátov a názvami miest.
 */
export async function renderEuroRadarImage(
  view: ViewBounds = DEFAULT_VIEW,
  environment?: ImageRenderEnvironment,
  options?: EuroMapImageOptions,
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas(environment);
  await drawAtmosphericBackground(ctx, environment);

  const [logo, frame] = await Promise.all([
    loadImage(logoAsset.url, environment),
    options
      ? options.radar && options.radarFrame
        ? loadImage(
            `/api/public/radar/opera/image?c=2&f=${encodeURIComponent(options.radarFrame.file)}`,
            environment,
          ).then((image) => ({ image, time: Date.parse(options.radarFrame?.time ?? "") }))
        : Promise.resolve({ image: null, time: null })
      : loadLatestOperaFrame(environment),
  ]);

  const time = new Date(frame.time ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  drawHeader(ctx, logo, "Počasie nad Európou");
  const pressureLabel = options?.pressureTime
    ? new Date(options.pressureTime).toLocaleString("sk-SK", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bratislava",
      })
    : "";
  drawTitle(
    ctx,
    "Európska meteorologická mapa",
    [frame.image ? `Radar ${time}` : "", pressureLabel ? `Tlak ${pressureLabel}` : ""]
      .filter(Boolean)
      .join(" · "),
    ACCENT,
  );

  const mapBox: Box = { x: 48, y: 196, w: W - 96, h: 700 };

  const wx0 = mercX(view.west);
  const wx1 = mercX(view.east);
  const wy0 = mercY(view.north);
  const wy1 = mercY(view.south);
  const dx = Math.max(1e-6, wx1 - wx0);
  const dy = Math.max(1e-6, wy1 - wy0);
  const scale = Math.max(mapBox.w / dx, mapBox.h / dy);
  const originX = ((wx0 + wx1) / 2) * scale - mapBox.w / 2;
  const originY = ((wy0 + wy1) / 2) * scale - mapBox.h / 2;
  const project = (lon: number, lat: number): [number, number] => [
    mapBox.x + mercX(lon) * scale - originX,
    mapBox.y + mercY(lat) * scale - originY,
  ];

  ctx.save();
  roundRect(ctx, mapBox.x, mapBox.y, mapBox.w, mapBox.h, 18);
  ctx.clip();
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);

  await drawTileBasemap(ctx, mapBox, view, "sat", scale, originX, originY, environment);

  if (frame.image) {
    const [x0, y0] = project(OPERA_VIEW_BOUNDS.west, OPERA_VIEW_BOUNDS.north);
    const [x1, y1] = project(OPERA_VIEW_BOUNDS.east, OPERA_VIEW_BOUNDS.south);
    ctx.globalAlpha = 0.9;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(frame.image, x0, y0, x1 - x0, y1 - y0);
    ctx.globalAlpha = 1;
  }

  if (options?.pressureTime) {
    // izobary DWD presne pre výrez obrázka (normalizované mercatorové súradnice)
    const url = pressureImageUrl(
      {
        x0: originX / scale,
        y0: originY / scale,
        x1: (originX + mapBox.w) / scale,
        y1: (originY + mapBox.h) / scale,
      },
      options.pressureTime,
      mapBox.w * 2,
      mapBox.h * 2,
    );
    const isobars = await loadImage(url, environment);
    if (isobars) ctx.drawImage(isobars, mapBox.x, mapBox.y, mapBox.w, mapBox.h);
  }
  await drawTileBasemap(ctx, mapBox, view, "ref", scale, originX, originY, environment);
  ctx.restore();

  ctx.save();
  roundRect(ctx, mapBox.x, mapBox.y, mapBox.w, mapBox.h, 18);
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const y = mapBox.y + mapBox.h + 18;
  drawChip(ctx, 48, y, frame.image ? `Radar OPERA · ${time}` : "Satelitný podklad", ACCENT);
  if (frame.image) drawDbzScale(ctx, 48, y + 76, W - 96);
  drawFooter(ctx, "OPERA / DWD ICON · Esri, Vantor, Earthstar Geographics");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { blob, dataUrl: canvas.toDataURL("image/png") };
}
