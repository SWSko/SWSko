import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  drawCloudScape,
  drawHeader,
  drawFooter,
  loadImage,
  PALETTE,
  polygonsOf,
  makeProjection,
  viewFrame,
} from "@/lib/report-image";
import { drawMercatorImage, RADAR_REGION_BOUNDS } from "@/lib/radar-image";
import {
  colorAt,
  drawHeatLegend,
  HEAT_SCALES,
  pressureStops,
  type HeatKind,
  type HeatStops,
} from "@/lib/heat";
import { makeIdw } from "@/lib/idw";
import { DBZ_TICKS } from "@/lib/dbz-colors";
import { dbzTickX, fillDbzBar } from "@/lib/dbz-scale";
import {
  STRIKE_WINDOW_MIN,
  VIDEO_TITLES,
  videoDimensions,
  type SteadyFrames,
  type VideoFrame,
  type VideoFormat,
  type VideoKind,
  type VideoPoint,
  type VideoRange,
} from "@/lib/map-video";
import { encodeVideo } from "@/lib/map-video-encode";
import { precipRangeLabel } from "@/lib/precip-range";

const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";
/** Jemnosť plochy; medzi bunkami ju vyhladí zväčšenie. */
const CELL = 8;
const RADAR_PARALLEL = 6;

async function jsonGeo(url: string, signal: AbortSignal): Promise<FeatureCollection> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("Mapový podklad sa nepodarilo načítať.");
  return res.json();
}

async function radarImage(file: string, signal: AbortSignal): Promise<HTMLImageElement> {
  const response = await fetch(`/api/public/radar/shmu/image?c=2&f=${encodeURIComponent(file)}`, {
    signal,
  });
  if (!response.ok)
    throw new Error("Radarový snímok sa nepodarilo načítať. Skúste prípravu znova.");
  const url = URL.createObjectURL(await response.blob());
  try {
    const image = await loadImage(url);
    if (!image) throw new Error("Radarový snímok sa nepodarilo dekódovať.");
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type VideoRenderOptions = {
  range: VideoRange;
  format: VideoFormat;
  area: "sk" | "region";
  fps: number;
  /** čísla staníc nad plochou; pri radare a smere vetra bez účinku */
  values: boolean;
};

/** veličiny s plochou zo staníc */
type FieldKind = Exclude<VideoKind, "radar" | "lightning">;
const HEAT_KIND: Record<FieldKind, HeatKind> = {
  temp: "temp",
  gust: "wind",
  direction: "wind",
  pressure: "pressure",
  pressureTrend: "pressureTrend",
  rain: "precip",
};
const UNIT: Record<FieldKind, string> = {
  temp: "°C",
  gust: "km/h",
  direction: "km/h",
  pressure: "hPa",
  pressureTrend: "hPa/h",
  rain: "mm",
};
/** Farba výboja podľa veku: posledných 5 minút, 5 – 10 a 10 – 15 minút. */
const STRIKE_AGES = [
  { color: "#ffffff", radius: 4.6, label: "posledných 5 min" },
  { color: "#facc15", radius: 3.6, label: "5 – 10 min" },
  { color: "#f97316", radius: 2.8, label: "10 – 15 min" },
];
const strikesLabel = (n: number) =>
  `${n} ${n === 1 ? "výboj" : n >= 2 && n <= 4 ? "výboje" : "výbojov"} za ${STRIKE_WINDOW_MIN} minút`;

const heatValue = (kind: VideoKind, p: VideoPoint) =>
  kind === "direction" ? (p.speed ?? 0) : p.value;

/** Stanice s číslom sa vyberú raz pre celé video, aby čísla počas prehrávania nepreskakovali. */
export function labelledStations(
  frames: VideoFrame[],
  project: (lon: number, lat: number) => [number, number],
  gap: { x: number; y: number },
  /** prednosť majú stanice s najvyššou poslednou hodnotou (zrážky) */
  highest = false,
): Set<string> {
  const stations = new Map<string, { p: VideoPoint; n: number }>();
  for (const f of frames)
    for (const p of f.points) stations.set(p.id, { p, n: (stations.get(p.id)?.n ?? 0) + 1 });
  const placed: [number, number][] = [];
  const out = new Set<string>();
  for (const { p } of [...stations.values()].sort(
    (a, b) => b.n - a.n || (highest ? b.p.value - a.p.value : 0) || a.p.id.localeCompare(b.p.id),
  )) {
    const [x, y] = project(p.lon, p.lat);
    if (placed.some(([a, b]) => Math.abs(a - x) < gap.x && Math.abs(b - y) < gap.y)) continue;
    placed.push([x, y]);
    out.add(p.id);
  }
  return out;
}

/** Hustota výbojov; sila farby je spoločná pre celé video, aby medzi snímkami neblikala. */
function strikeLayer(
  strikes: { xy: [number, number] }[][],
  box: { x: number; y: number; w: number; h: number },
) {
  const scale = 0.5,
    radius = 18;
  const dens = document.createElement("canvas");
  dens.width = Math.ceil(box.w * scale);
  dens.height = Math.ceil(box.h * scale);
  const d = dens.getContext("2d", { willReadFrequently: true })!;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = radius * 2;
  const s = sprite.getContext("2d")!;
  const most = Math.max(...strikes.map((list) => list.length));
  const g = s.createRadialGradient(radius, radius, 0, radius, radius, radius);
  g.addColorStop(0, `rgba(0,0,0,${Math.min(0.5, 6 / Math.sqrt(most + 1))})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  s.fillStyle = g;
  s.fillRect(0, 0, radius * 2, radius * 2);
  return (ctx: CanvasRenderingContext2D, index: number) => {
    if (!strikes[index]!.length) return;
    d.clearRect(0, 0, dens.width, dens.height);
    for (const { xy } of strikes[index]!)
      d.drawImage(sprite, (xy[0] - box.x) * scale - radius, (xy[1] - box.y) * scale - radius);
    const img = d.getImageData(0, 0, dens.width, dens.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = img.data[i + 3]! / 255;
      if (v < 0.03) {
        img.data[i + 3] = 0;
        continue;
      }
      const [red, green, blue] = colorAt(HEAT_SCALES.lightning, v);
      img.data[i] = red;
      img.data[i + 1] = green;
      img.data[i + 2] = blue;
      img.data[i + 3] = Math.min(255, 70 + v * 200);
    }
    d.putImageData(img, 0, 0);
    ctx.drawImage(dens, box.x, box.y, box.w, box.h);
  };
}

async function createRenderer(
  { frames, step }: SteadyFrames,
  options: VideoRenderOptions,
  signal: AbortSignal,
) {
  const kind = options.range.kind;
  const { width, height } = videoDimensions(options.format);
  const layer = () => {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const context = c.getContext("2d");
    if (!context) throw new Error("Prehliadač nepodporuje kreslenie videa.");
    return [c, context] as const;
  };
  const [canvas, ctx] = layer();
  const [base, b] = layer();
  const [over, o] = layer();
  const [geo, borders, logo] = await Promise.all([
    jsonGeo("/data/sk-districts.geojson", signal),
    options.area === "region" ? jsonGeo("/data/europe-borders.geojson?v=2", signal) : null,
    loadImage(logoAsset.url),
  ]);
  signal.throwIfAborted();
  if (!logo) throw new Error("Logo SWS sa nepodarilo načítať.");
  await drawCloudScape(b, width, height);

  const unit = width / 1200,
    h = height / unit;
  // Pri Story zakrýva horný a dolný okraj rozhranie Instagramu, preto je obsah v strede.
  const mapH = options.area === "region" ? (options.format === "story" ? 740 : 700) : 640;
  const contentH = 216 + mapH + 250;
  const top = options.format === "story" ? Math.round((h - contentH) / 2) : 0;
  const lower = options.format === "fb" && options.area !== "region" ? 44 : 0;
  const box = { x: 48, y: top + 208 + lower, w: 1104, h: mapH };
  const project =
    options.area === "region"
      ? makeProjection(viewFrame(RADAR_REGION_BOUNDS), box)
      : makeProjection(geo, box);

  const skPath = new Path2D();
  const borderPath = new Path2D();
  const trace = (path: Path2D, collection: FeatureCollection) => {
    for (const f of collection.features) {
      // hranice štátov sú čiary, okresy sú plochy
      const lines = f.geometry.type === "MultiLineString" ? f.geometry.coordinates : null;
      for (const ring of lines ?? polygonsOf(f)) {
        ring.forEach(([lon, lat], i) => {
          const [x, y] = project(lon!, lat!);
          if (i) path.lineTo(x, y);
          else path.moveTo(x, y);
        });
        if (!lines) path.closePath();
      }
    }
  };
  trace(skPath, geo);
  if (borders) trace(borderPath, borders);
  const clipBox = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.rect(box.x, box.y, box.w, box.h);
    c.clip();
  };

  // podklad pod plochou
  b.save();
  b.scale(unit, unit);
  if (options.area === "region") {
    b.fillStyle = "rgba(7,13,24,0.82)";
    b.fillRect(box.x, box.y, box.w, box.h);
  }
  b.save();
  clipBox(b);
  b.fillStyle = PALETTE.land;
  b.fill(skPath);
  b.restore();
  b.fillStyle = PALETTE.accent;
  b.fillRect(48, top + 114, 6, 44);
  b.fillStyle = PALETTE.text;
  b.font = `900 40px ${FONT}`;
  b.fillText(VIDEO_TITLES[kind], 70, top + 148);
  b.fillStyle = PALETTE.muted;
  b.font = `500 19px ${FONT}`;
  b.fillText(precipRangeLabel(options.range), 70, top + 180);
  b.save();
  b.translate(0, options.format === "story" ? top + contentH - 1200 : h - 1200);
  drawFooter(b, kind === "lightning" ? "Dáta: Blitzortung.org" : "Dáta: SHMÚ");
  b.restore();

  const y = box.y + box.h + 54;
  let stops: HeatStops = [];
  if (kind === "radar") {
    fillDbzBar(b, box.x, y, box.w, 16);
    b.fillStyle = PALETTE.text;
    b.font = `600 17px ${FONT}`;
    DBZ_TICKS.forEach((v) => {
      b.textAlign = v ? "center" : "left";
      b.fillText(String(v), dbzTickX(v, box.x, box.w), y + 40);
    });
    b.textAlign = "left";
    b.fillStyle = PALETTE.muted;
    b.font = `500 17px ${FONT}`;
    b.fillText("Odrazivosť (dBZ) · >60: extrémne jadro s rizikom veľkých krúp", 48, y + 66);
  } else if (kind === "lightning") {
    const bar = b.createLinearGradient(48, 0, 1152, 0);
    HEAT_SCALES.lightning.forEach(([, color], i, all) =>
      bar.addColorStop(i / (all.length - 1), color),
    );
    b.fillStyle = bar;
    b.beginPath();
    b.roundRect(48, y, 1104, 16, 8);
    b.fill();
    b.font = `600 17px ${FONT}`;
    b.fillStyle = PALETTE.text;
    b.fillText("menej výbojov", 48, y + 40);
    b.textAlign = "right";
    b.fillText("viac výbojov", 1152, y + 40);
    b.textAlign = "left";
    if (options.values) {
      let x = 54;
      b.font = `500 17px ${FONT}`;
      for (const age of STRIKE_AGES) {
        b.fillStyle = age.color;
        b.beginPath();
        b.arc(x, y + 66, 5, 0, Math.PI * 2);
        b.fill();
        b.fillStyle = PALETTE.muted;
        b.fillText(age.label, x + 14, y + 72);
        x += b.measureText(age.label).width + 48;
      }
    }
  } else {
    stops =
      kind === "pressure"
        ? pressureStops(frames.flatMap((f) => f.points.map((p) => p.value)))
        : HEAT_SCALES[HEAT_KIND[kind]];
    drawHeatLegend(b, HEAT_KIND[kind], 48, y, 1104, UNIT[kind], PALETTE.text, stops);
    if (kind === "direction") {
      b.fillStyle = PALETTE.muted;
      b.font = `500 17px ${FONT}`;
      b.fillText("Šípky ukazujú, kam vietor fúka. Farba je jeho rýchlosť.", 48, y + 66);
    }
  }
  b.restore();

  // hranice nad plochou
  o.scale(unit, unit);
  clipBox(o);
  o.strokeStyle = "rgba(255,255,255,0.4)";
  o.lineWidth = 0.9;
  o.stroke(skPath);
  if (borders) {
    o.strokeStyle = "rgba(255,255,255,0.65)";
    o.lineWidth = 1.3;
    o.stroke(borderPath);
  }

  const story = options.format === "story";
  const font = story ? 24 : 20;
  const labels =
    options.values && kind !== "radar" && kind !== "direction" && kind !== "lightning"
      ? labelledStations(frames, project, { x: font * 2.6, y: font * 1.25 }, kind === "rain")
      : new Set<string>();

  // výrez plochy v bunkách
  const [wx, ny] = project(16.8, 49.65);
  const [ex, sy] = project(22.6, 47.7);
  const cols = Math.ceil((ex - wx) / CELL),
    rows = Math.ceil((sy - ny) / CELL);
  const field = document.createElement("canvas");
  field.width = cols;
  field.height = rows;
  const fctx = field.getContext("2d")!;
  const pixels = fctx.createImageData(cols, rows);
  const drawField = (points: VideoPoint[]) => {
    if (!points.length) return;
    const idw = makeIdw(
      points.map((p) => {
        const [px, py] = project(p.lon, p.lat);
        return [px, py, heatValue(kind, p)] as const;
      }),
    );
    for (let r = 0, i = 0; r < rows; r++)
      for (let c = 0; c < cols; c++, i += 4) {
        const { value } = idw(wx + (c + 0.5) * CELL, ny + (r + 0.5) * CELL);
        const [red, green, blue] = colorAt(stops, value);
        pixels.data[i] = red;
        pixels.data[i + 1] = green;
        pixels.data[i + 2] = blue;
        // kde nepršalo, ostane tmavá mapa ako na webe
        pixels.data[i + 3] = kind === "rain" && value < 0.1 ? 0 : 230;
      }
    fctx.putImageData(pixels, 0, 0);
    ctx.save();
    ctx.clip(skPath, "evenodd");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(field, wx, ny, cols * CELL, rows * CELL);
    ctx.restore();
  };

  // blesky: pri výreze Slovenska sa počítajú len výboje nad jeho územím
  const strikes =
    kind === "lightning"
      ? frames.map((f) =>
          f.points
            .map((p) => ({ xy: project(p.lon, p.lat), age: p.value }))
            .filter(({ xy: [x, py] }) =>
              options.area === "sk"
                ? o.isPointInPath(skPath, x * unit, py * unit, "evenodd")
                : x >= box.x && x <= box.x + box.w && py >= box.y && py <= box.y + box.h,
            ),
        )
      : [];
  if (kind === "lightning" && !strikes.some((s) => s.length))
    throw new Error(
      options.area === "sk"
        ? "Nad Slovenskom v tomto období neboli zaznamenané žiadne výboje."
        : "V tomto období neboli zaznamenané žiadne výboje.",
    );
  const drawStrikes = strikes.length ? strikeLayer(strikes, box) : null;

  // radar: ďalšie snímky sa sťahujú, kým sa kreslia a kódujú predchádzajúce
  const images = new Map<number, Promise<HTMLImageElement>>();
  const preload = (from: number) => {
    for (let i = from; i < Math.min(frames.length, from + RADAR_PARALLEL); i++) {
      const file = frames[i]!.file;
      if (!file || images.has(i)) continue;
      const task = radarImage(file, signal);
      task.catch(() => {});
      images.set(i, task);
    }
  };

  const draw = async (index: number) => {
    const frame = frames[index]!;
    preload(index);
    const image = await images.get(index);
    images.delete(index);
    signal.throwIfAborted();
    ctx.drawImage(base, 0, 0);
    ctx.save();
    ctx.scale(unit, unit);
    ctx.save();
    ctx.translate(0, top);
    drawHeader(
      ctx,
      logo,
      options.area === "region"
        ? "Slovensko a okolie · minulé merania"
        : "Slovensko · minulé merania",
      new Date(frame.time),
      "Čas merania (SR)",
    );
    ctx.restore();
    ctx.save();
    clipBox(ctx);
    if (image) {
      ctx.globalAlpha = 0.9;
      drawMercatorImage(ctx, image, project);
      ctx.globalAlpha = 1;
    } else if (drawStrikes) {
      ctx.save();
      if (options.area === "sk") ctx.clip(skPath, "evenodd");
      drawStrikes(ctx, index);
      ctx.restore();
    } else if (kind !== "radar") drawField(frame.points);
    ctx.restore();
    ctx.restore();
    ctx.drawImage(over, 0, 0);
    ctx.save();
    ctx.scale(unit, unit);
    if (kind === "direction") {
      for (const p of frame.points) {
        if (p.calm) continue;
        const [x, py] = project(p.lon, p.lat);
        ctx.save();
        ctx.translate(x, py);
        ctx.rotate(((p.value + 180) * Math.PI) / 180);
        ctx.beginPath();
        ctx.moveTo(0, 13);
        ctx.lineTo(0, -13);
        ctx.lineTo(-6, -5);
        ctx.moveTo(0, -13);
        ctx.lineTo(6, -5);
        ctx.lineCap = "round";
        ctx.strokeStyle = PALETTE.bg;
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = PALETTE.text;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      }
    } else if (kind === "lightning" && options.values) {
      ctx.save();
      clipBox(ctx);
      ctx.strokeStyle = "rgba(7,11,20,0.75)";
      ctx.lineWidth = 1.2;
      for (const { xy, age } of strikes[index]!) {
        const style = STRIKE_AGES[Math.min(2, Math.floor(age / 5))]!;
        ctx.fillStyle = style.color;
        ctx.beginPath();
        ctx.arc(xy[0], xy[1], style.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } else if (labels.size) {
      ctx.font = `800 ${font}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(7,11,20,0.9)";
      ctx.fillStyle = "#ffffff";
      for (const p of frame.points) {
        if (!labels.has(p.id) || (kind === "rain" && p.value < 0.1)) continue;
        const [x, py] = project(p.lon, p.lat);
        const label =
          kind === "temp" || kind === "pressureTrend" || (kind === "rain" && p.value < 10)
            ? (Math.round(p.value * 10) / 10 || 0).toFixed(1).replace(".", ",")
            : String(Math.round(p.value));
        ctx.strokeText(label, x, py);
        ctx.fillText(label, x, py);
      }
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText(
      [
        kind === "radar"
          ? `Radar SHMÚ · ${options.range.product === "zmax" ? "maximum" : "CAPPI 2 km"}`
          : kind === "lightning"
            ? strikesLabel(strikes[index]!.length)
            : `${frame.points.length} staníc SHMÚ`,
        kind === "rain" ? "spolu od začiatku obdobia" : "",
        step === 60 ? "krok 1 hodina" : step ? `krok ${step} min` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      48,
      box.y + box.h + 32,
    );
    ctx.restore();
  };
  const release = () => {
    for (const c of [canvas, base, over]) c.width = c.height = 1;
  };
  return { canvas, draw, release };
}

/** Vyrobí video zo zjednotených snímok; údaje ani výrez sa počas prípravy nemenia. */
export async function renderMapVideo(
  steady: SteadyFrames,
  options: VideoRenderOptions,
  signal: AbortSignal,
  onProgress: (done: number, total: number) => void,
) {
  const renderer = await createRenderer(steady, options, signal);
  try {
    const blob = await encodeVideo({
      canvas: renderer.canvas,
      count: steady.frames.length,
      fps: options.fps,
      draw: renderer.draw,
      signal,
      onProgress,
    });
    signal.throwIfAborted();
    return { blob, extension: blob.type.startsWith("video/mp4") ? "mp4" : "webm" };
  } finally {
    renderer.release();
  }
}
