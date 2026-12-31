import { finishMap, getZoomView, openMapClip, type ViewBox } from "@/lib/export-view";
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
  makeProjection,
  PALETTE,
  polygonsOf,
  type Projection,
  type ImageRenderEnvironment,
  type ReportImageResult,
} from "@/lib/report-image";
import { drawDbzScale } from "@/lib/dbz-scale";
const W = 1200;
const ACCENT = "#38bdf8";

/** Rovnaké hranice, aké používa radarová vrstva SHMÚ na mape. */
export const SHMU_BOUNDS = {
  south: 46.04688049237037,
  west: 13.6,
  north: 50.7,
  east: 23.804495372410756,
};

/** Výrez radaru: len Slovensko, alebo celý kompozit SHMÚ (~100–250 km za hranice). */
export type RadarArea = "sk" | "region";

/** Výrez „Slovensko a okolie“ – takmer celý kompozit SHMÚ (bez okrajových pixelov). */
export const RADAR_REGION_BOUNDS = { south: 46.15, west: 13.75, north: 50.6, east: 23.7 };

/** Väčšie mestá na orientáciu vo výreze „Slovensko a okolie“. */
export const RADAR_REGION_CITIES: Array<{ name: string; lat: number; lon: number }> = [
  { name: "Bratislava", lat: 48.148, lon: 17.107 },
  { name: "Košice", lat: 48.716, lon: 21.261 },
  { name: "Banská Bystrica", lat: 48.736, lon: 19.146 },
  { name: "Žilina", lat: 49.223, lon: 18.739 },
  { name: "Viedeň", lat: 48.208, lon: 16.373 },
  { name: "Budapešť", lat: 47.498, lon: 19.04 },
  { name: "Brno", lat: 49.195, lon: 16.607 },
  { name: "Ostrava", lat: 49.82, lon: 18.262 },
  { name: "Krakov", lat: 50.065, lon: 19.945 },
  { name: "Praha", lat: 50.076, lon: 14.438 },
  { name: "Linz", lat: 48.306, lon: 14.286 },
  { name: "Graz", lat: 47.071, lon: 15.439 },
  { name: "Debrecín", lat: 47.53, lon: 21.624 },
  { name: "Miškovec", lat: 48.104, lon: 20.79 },
  { name: "Užhorod", lat: 48.621, lon: 22.288 },
  { name: "Rzeszów", lat: 50.041, lon: 21.999 },
];

export type RadarArrow = { lat: number; lon: number; bearing: number; strength: number };

/** Načíta najnovší snímok radaru SHMÚ (PNG + čas). */
export async function loadLatestRadarFrame(
  environment?: ImageRenderEnvironment,
  product: "cappi2km" | "zmax" = "cappi2km",
): Promise<{
  image: HTMLImageElement | null;
  time: number | null;
}> {
  try {
    const framesUrl = `/api/public/radar/shmu/frames${product === "zmax" ? "?p=zmax" : ""}`;
    const res = await (environment?.fetch(framesUrl) ?? fetch(framesUrl));
    const data = (await res.json()) as { frames?: { file: string; time: string }[] };
    const frame = (data.frames ?? []).at(-1);
    if (!frame) return { image: null, time: null };
    const image = await loadImage(
      `/api/public/radar/shmu/image?c=2&f=${encodeURIComponent(frame.file)}`,
      environment,
    );
    return { image, time: image ? new Date(frame.time).getTime() : null };
  } catch {
    return { image: null, time: null };
  }
}

export type Drawable = CanvasImageSource & { width: number; height: number };

/**
 * Nakreslí snímok SHMÚ (v projekcii Mercator) do mapy s rovnomernou šírkou –
 * po vodorovných pásoch, aby polohy sedeli aj na väčšom výreze.
 */
export function drawMercatorImage(
  ctx: CanvasRenderingContext2D,
  image: Drawable,
  project: Projection,
) {
  const b = SHMU_BOUNDS;
  const merc = (lat: number) => Math.atanh(Math.sin((lat * Math.PI) / 180));
  const inv = (y: number) => (Math.asin(Math.tanh(y)) * 180) / Math.PI;
  const yTop = merc(b.north);
  const yBottom = merc(b.south);
  const strips = 48;
  for (let i = 0; i < strips; i++) {
    const sy0 = (i / strips) * image.height;
    const sy1 = ((i + 1) / strips) * image.height;
    const lat0 = inv(yTop - (sy0 / image.height) * (yTop - yBottom));
    const lat1 = inv(yTop - (sy1 / image.height) * (yTop - yBottom));
    const [x0, top] = project(b.west, lat0);
    const [x1, bottom] = project(b.east, lat1);
    // celé pixely bez prekrytia: pri priehľadnosti by sa prekryté riadky zdvojili (vodorovné čiary)
    const y0 = Math.round(top);
    const y1 = Math.round(bottom);
    if (y1 <= y0) continue;
    ctx.drawImage(image, 0, sy0, image.width, sy1 - sy0, x0, y0, x1 - x0, y1 - y0);
  }
}

/** Hranice štátov pre výrez „Slovensko a okolie“ v obrázkoch. */
export function loadRegionBorders(
  environment?: ImageRenderEnvironment,
): Promise<FeatureCollection | null> {
  const url = "/data/europe-borders.geojson?v=2";
  return (environment?.fetch(url) ?? fetch(url))
    .then((r) => r.json() as Promise<FeatureCollection>)
    .catch(() => null);
}

/**
 * Výrez „Slovensko a okolie“: okresy SR, hranice štátov a mestá.
 * `under` kreslí vrstvu pod hranicami (radar); dáta kreslí volajúci cez vrátenú projekciu.
 */
export function drawRegionMap(
  ctx: CanvasRenderingContext2D,
  box: { x: number; y: number; w: number; h: number },
  skGeo: FeatureCollection,
  borders: FeatureCollection | null,
  under: ((project: Projection) => void) | null = null,
  /** vlastný výrez bez priblíženia (napr. vyšší výrez pre story) */
  bounds?: ViewBox,
): Projection {
  const zoom = getZoomView();
  const r = zoom ?? bounds ?? RADAR_REGION_BOUNDS;
  const frame: FeatureCollection = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [r.west, r.south],
              [r.east, r.south],
              [r.east, r.north],
              [r.west, r.north],
              [r.west, r.south],
            ],
          ],
        },
      },
    ],
  };
  const project = makeProjection(frame, box);
  const [fx0, fy0] = project(r.west, r.north);
  const [fx1, fy1] = project(r.east, r.south);

  // priblížená mapa: orezanie nechávame otvorené pre dáta, ukončí ho finishMap
  if (zoom) openMapClip(ctx, [fx0, fy0, fx1 - fx0, fy1 - fy0]);
  else {
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx0, fy0, fx1 - fx0, fy1 - fy0);
    ctx.clip();
  }
  ctx.fillStyle = "#0b1424";
  ctx.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);

  // Slovensko výraznejšie
  for (const f of skGeo.features) {
    ctx.beginPath();
    for (const ring of polygonsOf(f)) {
      ring.forEach(([lon, lat], i) => {
        const [px, py] = project(lon as number, lat as number);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    }
    ctx.fillStyle = PALETTE.land;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }

  if (under) under(project);

  // hranice štátov
  if (borders) {
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 1.1;
    ctx.setLineDash([6, 3]);
    for (const f of borders.features) {
      const g = f.geometry;
      const lines =
        g.type === "LineString"
          ? [g.coordinates]
          : g.type === "MultiLineString"
            ? g.coordinates
            : g.type === "Polygon"
              ? g.coordinates
              : g.type === "MultiPolygon"
                ? g.coordinates.flat()
                : [];
      for (const line of lines) {
        ctx.beginPath();
        line.forEach(([lon, lat], i) => {
          const [px, py] = project(lon as number, lat as number);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }

  // mestá
  ctx.font = "600 15px Inter, Arial, sans-serif";
  ctx.textBaseline = "middle";
  for (const c of RADAR_REGION_CITIES) {
    const [px, py] = project(c.lon, c.lat);
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(7,11,20,0.85)";
    ctx.strokeText(c.name, px + 7, py);
    ctx.fillText(c.name, px + 7, py);
  }
  if (zoom) return project;
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.strokeRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  return project;
}

/** Hranice okresov nad radarom: svetlá čiara s tmavým lemom, čitateľná na každej farbe stupnice. */
export function strokeRadarOutline(
  ctx: CanvasRenderingContext2D,
  geo: FeatureCollection,
  project: (lon: number, lat: number) => readonly number[],
) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const { geometry: g } of geo.features) {
    const polygons =
      g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : [];
    for (const ring of polygons.flat())
      ring.forEach((c, i) => {
        const [x, y] = project(c[0]!, c[1]!);
        if (i) ctx.lineTo(x!, y!);
        else ctx.moveTo(x!, y!);
      });
  }
  ctx.strokeStyle = "rgba(11,18,32,0.55)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** Výrez Slovensko: okresy a radar orezaný na mapu. */
export async function drawSkMap(
  ctx: CanvasRenderingContext2D,
  mapBox: { x: number; y: number; w: number; h: number },
  geo: FeatureCollection,
  image: Drawable | null | undefined,
  /** vlastný výrez (napr. celý rozsah radaru v story); inak priblíženie zo stránky */
  view?: ViewBox,
) {
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land, view ? { view } : {});
  if (!image) return;
  const [x0, y0] = project(SHMU_BOUNDS.west, SHMU_BOUNDS.north);
  const [x1, y1] = project(SHMU_BOUNDS.east, SHMU_BOUNDS.south);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapBox.x, mapBox.y, mapBox.w, mapBox.h);
  ctx.clip();
  ctx.globalAlpha = 0.85;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(image, x0, y0, x1 - x0, y1 - y0);
  strokeRadarOutline(ctx, geo, project);
  ctx.restore();
}

/** Zdieľateľná PNG grafika s najaktuálnejším radarovým snímkom a smerom pohybu. */
export async function renderRadarImage(
  environment?: ImageRenderEnvironment,
  area: RadarArea = "sk",
  product: "cappi2km" | "zmax" = "cappi2km",
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas(environment);
  await drawAtmosphericBackground(ctx, environment);

  const getJson = (url: string) =>
    (environment?.fetch(url) ?? fetch(url)).then((r) => r.json() as Promise<FeatureCollection>);
  const [logo, geo, frame, borders] = await Promise.all([
    loadImage(logoAsset.url, environment),
    getJson("/data/sk-districts.geojson"),
    loadLatestRadarFrame(environment, product),
    area === "region" ? loadRegionBorders(environment) : null,
  ]);

  const time = new Date(frame.time ?? Date.now()).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  drawHeader(
    ctx,
    logo,
    area === "region" ? "Radar zrážok – Slovensko a okolie" : "Radar zrážok nad Slovenskom",
  );
  drawTitle(ctx, "Radarový snímok", `Snímok o ${time}`, ACCENT);

  const mapBox = { x: 48, y: 196, w: W - 96, h: 700 };
  if (area === "region") {
    const image = (frame.image as Drawable | null | undefined) ?? null;
    drawRegionMap(
      ctx,
      mapBox,
      geo,
      borders,
      image
        ? (project) => {
            ctx.globalAlpha = 0.9;
            ctx.imageSmoothingEnabled = true;
            drawMercatorImage(ctx, image, project);
            ctx.globalAlpha = 1;
          }
        : null,
    );
  } else {
    await drawSkMap(ctx, mapBox, geo, frame.image as Drawable | null | undefined);
  }

  finishMap(ctx);
  const y = mapBox.y + mapBox.h + 18;
  drawChip(
    ctx,
    48,
    y,
    `Radar SHMÚ · ${product === "zmax" ? "maximum" : "CAPPI 2 km"} · ${time}`,
    ACCENT,
  );

  drawDbzScale(ctx, 48, y + 76, W - 96);

  drawFooter(ctx, "Dáta: SHMÚ · RainViewer");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  const skipDataUrl = environment?.skipDataUrl;
  return { dataUrl: skipDataUrl ? "" : canvas.toDataURL("image/png"), blob };
}

export function radarImageFilename(area: RadarArea = "sk"): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-radar${area === "region" ? "-okolie" : ""}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
