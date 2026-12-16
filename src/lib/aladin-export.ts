import type { AladinLayer } from "@/lib/aladin";
import logoAsset from "@/assets/logo.png.asset.json";
import { drawCloudScape, drawHeader, drawFooter, PALETTE } from "@/lib/report-image";

/** Farba položky stupnice (8-miestny hex = s priehľadnosťou). */
export function legendColor(c: string): string {
  if (c.length !== 9) return c;
  const a = parseInt(c.slice(7), 16) / 255;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${a})`;
}

/** Popisy na hraniciach pásovej stupnice: pozícia 0–1 a číslo (najviac ~11 popisov). */
export function barTicks(spec: AladinLayer): Array<{ pos: number; label: string }> {
  const n = spec.legend.length;
  const edges: Array<number | null> = spec.range
    ? Array.from({ length: n + 1 }, (_, k) => {
        const range = spec.range;
        return range ? range[0] + (k * (range[1] - range[0])) / n : 0;
      })
    : [null, ...spec.legend.slice(1).map((l) => l.v), null];
  const every = Math.max(1, Math.ceil(edges.length / 11));
  const out: Array<{ pos: number; label: string }> = [];
  edges.forEach((v, k) => {
    if (v == null) return;
    // s krokom `tick` popis len na jeho násobkoch, inak najviac ~11 rovnomerne
    if (spec.tick ? Math.abs(v / spec.tick - Math.round(v / spec.tick)) > 1e-6 : k % every) return;
    out.push({ pos: k / n, label: String(Math.round(v * 10) / 10).replace("-", "−") });
  });
  return out;
}

const BASE =
  "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile";
const REF =
  "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile";

type Bounds = [[number, number], [number, number]];

/** Project the original model image into the selected export area without stretching it. */
export function exportGeometry(bounds: Bounds, viewBounds: Bounds = bounds) {
  const [[south, west], [north, east]] = viewBounds;
  const z = Math.min(9, Math.max(5, Math.round(Math.log2((1400 * 360) / (256 * (east - west))))));
  const world = 256 * 2 ** z;
  const X = (lon: number) => ((lon + 180) / 360) * world;
  const Y = (lat: number) => {
    const r = (lat * Math.PI) / 180;
    return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * world;
  };
  const x0 = X(west);
  const y0 = Y(north);
  const W = Math.round(X(east) - x0);
  const H = Math.round(Y(south) - y0);
  const [[modelSouth, modelWest], [modelNorth, modelEast]] = bounds;
  return {
    z,
    X,
    Y,
    x0,
    y0,
    W,
    H,
    frame: {
      x: X(modelWest) - x0,
      y: Y(modelNorth) - y0,
      width: X(modelEast) - X(modelWest),
      height: Y(modelSouth) - Y(modelNorth),
    },
  };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Jemné hranice štátov (public/data/europe-borders.geojson): tmavý lem + tenká svetlá čiara. */
async function drawBorders(
  ctx: CanvasRenderingContext2D,
  px: (lon: number, lat: number) => [number, number],
): Promise<void> {
  const geo = (await fetch("/data/europe-borders.geojson")
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)) as {
    features: Array<{ geometry: { type: string; coordinates: number[][][] } }>;
  } | null;
  if (!geo) return;
  ctx.beginPath();
  for (const f of geo.features) {
    const lines =
      f.geometry.type === "LineString"
        ? [f.geometry.coordinates as unknown as number[][]]
        : f.geometry.coordinates;
    for (const line of lines) {
      line.forEach(([lon, lat], i) => {
        if (lon == null || lat == null) return;
        const [x, y] = px(lon, lat);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
    }
  }
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(10,14,24,0.45)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1;
  ctx.stroke();
  await drawSkBorder(ctx, px);
}

/** Hranica SK jemne zvýraznená (o niečo hrubšia biela čiara s tmavým lemom). */
async function drawSkBorder(
  ctx: CanvasRenderingContext2D,
  px: (lon: number, lat: number) => [number, number],
): Promise<void> {
  const geo = await fetch("/data/sk-districts.geojson")
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  if (!geo) return;
  const { outlineOf } = await import("@/lib/geo-outline");
  ctx.beginPath();
  for (const f of outlineOf(geo).features)
    for (const line of f.geometry.coordinates)
      line.forEach(([lon, lat], i) => {
        if (lon == null || lat == null) return;
        const [x, y] = px(lon, lat);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(10,14,24,0.55)";
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

/**
 * Obrázok mapy na stiahnutie: podklad (Esri), vrstva ALADIN, hranice štátov a názvy,
 * pod mapou stupnica a popis (čas platnosti, beh, zdroj).
 */
export async function renderAladinPng(opts: {
  frameUrl: string;
  bounds: Bounds;
  viewBounds?: Bounds;
  spec: AladinLayer;
  caption: string;
}): Promise<{ dataUrl: string; blob: Blob }> {
  const { z, X, Y, x0, y0, W, H, frame: placement } = exportGeometry(opts.bounds, opts.viewBounds);
  const LEG = opts.spec.style === "bar" ? 92 : 64;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H + LEG;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  ctx.fillStyle = "#16181d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tiles: Array<{ tx: number; ty: number }> = [];
  for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + W) / 256); tx++)
    for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + H) / 256); ty++)
      tiles.push({ tx, ty });
  const draw = async (url: string) => {
    const imgs = await Promise.all(tiles.map((t) => loadImage(`${url}/${z}/${t.ty}/${t.tx}`)));
    imgs.forEach((img, i) => {
      const tile = tiles[i];
      if (img && tile) ctx.drawImage(img, tile.tx * 256 - x0, tile.ty * 256 - y0);
    });
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  await draw(BASE);
  const frame = await loadImage(opts.frameUrl);
  if (!frame) throw new Error("Obrázok vrstvy sa nepodarilo načítať.");
  ctx.globalAlpha = 0.85;
  ctx.drawImage(frame, placement.x, placement.y, placement.width, placement.height);
  ctx.globalAlpha = 1;
  await draw(REF);
  await drawBorders(ctx, (lon, lat) => [X(lon) - x0, Y(lat) - y0]);
  ctx.restore();

  // stupnica
  const spec = opts.spec;
  ctx.fillStyle = "#16181d";
  ctx.fillRect(0, H, W, LEG);
  ctx.font = "13px Inter, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  const pad = 16;
  if (spec.style === "bar") {
    const bw = W - 2 * pad;
    const cell = bw / spec.legend.length;
    spec.legend.forEach((l, i) => {
      ctx.fillStyle = legendColor(l.c);
      ctx.fillRect(pad + i * cell, H + 12, Math.ceil(cell), 18);
    });
    ctx.fillStyle = "#c9ced6";
    ctx.textAlign = "center";
    for (const t of barTicks(spec)) ctx.fillText(t.label, pad + t.pos * bw, H + 44);
    ctx.textAlign = "left";
    ctx.fillText(
      `${spec.label}${spec.unit ? ` (${spec.unit})` : ""}${spec.note ? ` ${spec.note}` : ""}`,
      pad,
      H + 66,
    );
  } else {
    let x = pad;
    ctx.textAlign = "left";
    ctx.fillStyle = "#c9ced6";
    const head = `${spec.label}${spec.unit ? ` (${spec.unit})` : ""}`;
    ctx.fillText(head, x, H + 20);
    x += ctx.measureText(head).width + 14;
    spec.legend.forEach((l, i) => {
      const label = l.t ?? (l.v <= -99 ? `< ${spec.legend[i + 1]?.v}` : `≥ ${l.v}`);
      const w = 18 + ctx.measureText(label).width + 12;
      if (x + w > W - pad) return;
      ctx.fillStyle = legendColor(l.c);
      ctx.fillRect(x, H + 14, 14, 12);
      ctx.fillStyle = "#c9ced6";
      ctx.fillText(label, x + 18, H + 20);
      x += w;
    });
  }
  ctx.fillStyle = "#8b929c";
  ctx.textAlign = "left";
  ctx.fillText(opts.caption, pad, H + LEG - 12);

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png"),
  );
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export type ModelImageFormat = "original" | "fb" | "story";
export type ModelImageMetadata = {
  title: string;
  model: string;
  validAt: string;
  run: string;
  credit: string;
  area: string;
};

/** Fit the entire selected map and legend; social formats must never crop or stretch them. */
export function modelFormatGeometry(width: number, height: number, format: ModelImageFormat) {
  const W = format === "original" ? Math.max(1200, width) : format === "fb" ? 1200 : 1080;
  const unit = W / 1200;
  const H =
    format === "original"
      ? Math.round((height * (W - 96 * unit)) / width + 336 * unit)
      : format === "fb"
        ? 1200
        : 1920;
  const top = 196 * unit;
  const bottom = H - 140 * unit;
  const scale = Math.min((W - 96 * unit) / width, (bottom - top) / height);
  return {
    W,
    H,
    x: (W - width * scale) / 2,
    y: top + (bottom - top - height * scale) / 2,
    width: width * scale,
    height: height * scale,
  };
}

export async function formatModelImage(
  source: string,
  format: ModelImageFormat,
  metadata: ModelImageMetadata,
) {
  const [image, logo] = await Promise.all([loadImage(source), loadImage(logoAsset.url)]);
  if (!image) throw new Error("Náhľad sa nepodarilo načítať.");
  const g = modelFormatGeometry(image.width, image.height, format);
  const canvas = document.createElement("canvas");
  canvas.width = g.W;
  canvas.height = g.H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Obrázok sa nepodarilo vytvoriť.");
  await drawCloudScape(ctx, g.W, g.H);
  const unit = g.W / 1200;
  ctx.save();
  ctx.scale(unit, unit);
  drawHeader(
    ctx,
    logo,
    `${metadata.model} · ${metadata.area}`,
    new Date(metadata.validAt),
    "Platnosť predpovede",
  );
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(48, 114, 6, 44);
  ctx.fillStyle = PALETTE.text;
  let titleSize = 42;
  ctx.font = `900 ${titleSize}px system-ui, sans-serif`;
  while (ctx.measureText(metadata.title).width > 1080 && titleSize > 20) {
    titleSize -= 1;
    ctx.font = `900 ${titleSize}px system-ui, sans-serif`;
  }
  ctx.fillText(metadata.title, 70, 148);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillText(`Beh modelu: ${metadata.run} · čas v SR`, 70, 178);
  ctx.save();
  ctx.translate(0, g.H / unit - 1200);
  drawFooter(ctx, `Dáta © ${metadata.credit}`);
  ctx.restore();
  ctx.restore();
  ctx.drawImage(image, g.x, g.y, g.width, g.height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png"),
  );
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}
