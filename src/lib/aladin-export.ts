import type { AladinLayer } from "@/lib/aladin";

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
    ? Array.from(
        { length: n + 1 },
        (_, k) => spec.range![0] + (k * (spec.range![1] - spec.range![0])) / n,
      )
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
    z, X, Y, x0, y0, W, H,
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
        const [x, y] = px(lon!, lat!);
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
}

/**
 * Obrázok mapy na stiahnutie: podklad (Esri), vrstva ALADIN, hranice štátov a názvy,
 * pod mapou stupnica a popis (čas platnosti, beh, zdroj).
 */
export async function exportAladinPng(opts: {
  frameUrl: string;
  bounds: Bounds;
  viewBounds?: Bounds;
  spec: AladinLayer;
  caption: string;
  fileName: string;
}): Promise<void> {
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
      if (img) ctx.drawImage(img, tiles[i]!.tx * 256 - x0, tiles[i]!.ty * 256 - y0);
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
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = opts.fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
