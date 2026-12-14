import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import { finishMap } from "@/lib/export-view";
import { drawAreaBaseMap, heatForArea } from "@/lib/area-map-image";
import type { MapArea } from "@/lib/map-area";
import {
  drawHeatLegend,
  getExportOptions,
  getHeatMode,
  type HeatKind,
  type HeatPointLL,
  type HeatStops,
} from "@/lib/heat";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawFooter,
  drawHeader,
  drawStatCard,
  drawTitle,
  IMG_H,
  IMG_W,
  loadImage,
  PALETTE,
  type Projection,
  type ReportImageResult,
} from "@/lib/report-image";
import {
  FONT,
  STORY_H,
  STORY_M,
  STORY_W,
  canvasToResult,
  createStoryCanvas,
  drawStoryFooter,
  drawStoryHeader,
  drawStoryTitle,
  loadStoryAssets,
  storyBackground,
} from "@/lib/story-image";

/** Hodnota stanice v obrázku: text, farba a voliteľne smer vetra (odkiaľ fúka, °). */
export type StationImagePoint = {
  lat: number;
  lon: number;
  text: string;
  color: string;
  dir?: number | null;
  /** väčšie číslo = pri prekrytí má stanica prednosť */
  priority?: number;
};

/** Zadanie obrázka mapy staníc (smer vetra, tlak, bilancia…). */
export type StationImageSpec = {
  /** podnadpis vedľa loga */
  header: string;
  title: string;
  subtitle: string;
  accent: string;
  points: StationImagePoint[];
  legend: { color: string; label: string }[];
  legendTitle?: string;
  cardsTitle?: string;
  cards: { name: string; value: string; color: string }[];
  /** začiatok názvu súboru, napr. „sws-tlak“ */
  filename: string;
  /** poznámka vpravo v päte */
  source?: string;
  /** výrez mapy (predvolene len Slovensko) */
  area?: MapArea;
  /** farebná plocha (ak je na stránke zapnutá „Plocha“) */
  heat?: { kind: HeatKind; points: HeatPointLL[]; unit: string; stops?: HeatStops };
};

/** Je v obrázku zapnutá plocha? Vráti aj voľby hodnôt a kariet. */
function heatState(spec: StationImageSpec) {
  const on = !!spec.heat && getHeatMode(spec.heat.kind);
  const opts = getExportOptions();
  return { on, values: !on || opts.showValues, top: !on || opts.showTop };
}

/** Podklad mapy podľa výrezu, plocha a štítky staníc. */
async function drawMapLayer(
  ctx: CanvasRenderingContext2D,
  geo: FeatureCollection,
  box: { x: number; y: number; w: number; h: number },
  spec: StationImageSpec,
  minDist: number,
) {
  const hs = heatState(spec);
  const area = spec.area ?? "sk";
  const heatDraw =
    hs.on && spec.heat
      ? await heatForArea(ctx, area, geo, spec.heat.points, spec.heat.kind, spec.heat.stops)
      : null;
  const project = await drawAreaBaseMap(ctx, geo, box, area, undefined, heatDraw?.under);
  heatDraw?.after(project);
  if (hs.values) drawPoints(ctx, project, spec.points, minDist);
  finishMap(ctx);
}

/** Legenda: pri ploche farebný pruh, inak bodky. Vráti y pod legendou. */
function drawAnyLegend(
  ctx: CanvasRenderingContext2D,
  spec: StationImageSpec,
  x: number,
  y: number,
  w: number,
): number {
  if (heatState(spec).on && spec.heat) {
    if (spec.legendTitle) {
      ctx.save();
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.textBaseline = "middle";
      ctx.fillText(spec.legendTitle, x, y);
      ctx.restore();
      y += 16;
    }
    drawHeatLegend(ctx, spec.heat.kind, x, y, w, spec.heat.unit, PALETTE.muted, spec.heat.stops);
    return y + 48;
  }
  return drawLegend(ctx, spec, x, y, w);
}

const SOURCE = "Dáta: SHMÚ open data";

/** Vykreslí štítky staníc; prekrývajúce sa vynechá (prednosť má vyššia priorita). */
function drawPoints(
  ctx: CanvasRenderingContext2D,
  project: Projection,
  points: StationImagePoint[],
  minDist: number,
) {
  const placed: [number, number][] = [];
  const sorted = [...points].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  for (const p of sorted) {
    const [x, y] = project(p.lon, p.lat);
    if (placed.some(([px, py]) => Math.abs(px - x) < minDist && Math.abs(py - y) < minDist * 0.55))
      continue;
    placed.push([x, y]);
    ctx.save();
    ctx.font = `800 17px ${FONT}`;
    const hasDir = typeof p.dir === "number" && Number.isFinite(p.dir);
    const tw = ctx.measureText(p.text).width;
    const w = tw + (hasDir ? 26 : 0) + 14;
    const h = 26;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 8);
    ctx.fillStyle = "rgba(8,14,28,0.82)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();
    let tx = x - w / 2 + 7;
    if (hasDir) {
      // šípka ukazuje, KAM vietor fúka
      ctx.save();
      ctx.translate(tx + 10, y);
      ctx.rotate((((p.dir as number) + 180) * Math.PI) / 180);
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(6, 4);
      ctx.lineTo(0, 1);
      ctx.lineTo(-6, 4);
      ctx.closePath();
      ctx.moveTo(0, 1);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.fillRect(-1.2, 0, 2.4, 9);
      ctx.restore();
      tx += 24;
    }
    ctx.fillStyle = p.color;
    ctx.textBaseline = "middle";
    ctx.fillText(p.text, tx, y + 1);
    ctx.restore();
  }
}

/** Legenda farieb v riadkoch; vráti y pod legendou. */
function drawLegend(
  ctx: CanvasRenderingContext2D,
  spec: StationImageSpec,
  x: number,
  y: number,
  maxW: number,
): number {
  if (!spec.legend.length) return y;
  ctx.save();
  ctx.textBaseline = "middle";
  let cx = x;
  if (spec.legendTitle) {
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(spec.legendTitle, cx, y);
    cx += ctx.measureText(spec.legendTitle).width + 18;
  }
  ctx.font = `600 14px ${FONT}`;
  for (const it of spec.legend) {
    const w = 18 + ctx.measureText(it.label).width + 18;
    if (cx + w > x + maxW) {
      cx = x;
      y += 26;
    }
    ctx.beginPath();
    ctx.arc(cx + 6, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = it.color;
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(it.label, cx + 18, y);
    cx += w;
  }
  ctx.restore();
  return y + 26;
}

async function loadAssets() {
  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);
  return { logo, geo };
}

/** Obrázok pre Facebook (1200 × 1200). */
export async function renderStationMapImage(spec: StationImageSpec): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);
  const { logo, geo } = await loadAssets();
  drawHeader(ctx, logo, spec.header);
  drawTitle(ctx, spec.title, spec.subtitle, spec.accent);

  const mapBox = { x: 48, y: 196, w: IMG_W - 96, h: 620 };
  await drawMapLayer(ctx, geo, mapBox, spec, 62);

  let y = drawAnyLegend(ctx, spec, 48, mapBox.y + mapBox.h + 28, IMG_W - 96) + 14;
  if (spec.cards.length && heatState(spec).top) {
    if (spec.cardsTitle) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 22px ${FONT}`;
      ctx.textBaseline = "alphabetic";
      ctx.fillText(spec.cardsTitle, 48, y + 6);
      y += 22;
    }
    const cardW = 352;
    const cardH = 60;
    const gap = 16;
    spec.cards.slice(0, 6).forEach((c, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cy = y + row * (cardH + gap);
      if (cy + cardH > IMG_H - 90) return;
      drawStatCard(ctx, 48 + col * (cardW + gap), cy, cardW, cardH, c.name, c.value, c.color);
    });
  }

  drawFooter(ctx, spec.source ?? SOURCE);
  return canvasToResult(canvas);
}

/** Instagram Story verzia (1080 × 1920). */
export async function renderStationMapStory(spec: StationImageSpec): Promise<ReportImageResult> {
  const { canvas, ctx } = createStoryCanvas();
  await storyBackground(ctx);
  const { logo, geo } = await loadStoryAssets();
  const M = STORY_M;
  const W = STORY_W;

  drawStoryHeader(ctx, logo, spec.header);
  const titleY = 220;
  drawStoryTitle(ctx, spec.title, spec.subtitle, spec.accent, titleY);

  const cards = heatState(spec).top ? spec.cards.slice(0, 8) : [];
  const cardH = 68;
  const gap = 14;
  const rows = Math.ceil(cards.length / 2);
  const cardsH = cards.length ? 34 + rows * cardH + (rows - 1) * gap : 0;
  const legendH = spec.legend.length || spec.heat ? 90 : 0;
  const bottomY = STORY_H - 136;
  const cardsY = bottomY - cardsH;
  const legendY = cardsY - legendH;
  const topY = titleY + 60;
  const mapH = Math.max(420, Math.min(720, legendY - 24 - topY));
  const mapY = topY + Math.max(0, Math.round((legendY - 24 - topY - mapH) / 2));
  const mapBox = { x: M, y: mapY, w: W - M * 2, h: mapH };
  await drawMapLayer(ctx, geo, mapBox, spec, 58);

  drawAnyLegend(ctx, spec, M, legendY + 20, W - M * 2);

  if (cards.length) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.textBaseline = "alphabetic";
    if (spec.cardsTitle) ctx.fillText(spec.cardsTitle, M, cardsY + 22);
    const cardW = (W - M * 2 - gap) / 2;
    cards.forEach((c, i) => {
      drawStatCard(
        ctx,
        M + (i % 2) * (cardW + gap),
        cardsY + 34 + Math.floor(i / 2) * (cardH + gap),
        cardW,
        cardH,
        c.name,
        c.value,
        c.color,
      );
    });
  }

  drawStoryFooter(ctx, spec.source ?? SOURCE);
  return canvasToResult(canvas);
}

/** Názov súboru s dátumom a časom, napr. „sws-tlak-20261214-1835.png“. */
export function stationMapFilename(prefix: string): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${prefix}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
