import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawFooter,
  drawGlassPanel,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  roundRect,
  type ReportImageResult,
} from "@/lib/report-image";
import { tempColor } from "@/lib/temperature-image";
import { featureContains } from "@/lib/geo-utils";
import type { WindowExtremes, WindowStation } from "@/lib/temp-window.functions";

const W = 1200;

const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
    timeZone: "Europe/Bratislava",
  });
}

/** Malý štítok s teplotou pri stanici. */
function drawSmallLabel(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  temp: number,
) {
  const color = tempColor(temp);
  const label = `${temp.toFixed(1)}°`;
  ctx.font = `800 16px ${FONT}`;
  const bw = ctx.measureText(label).width + 14;
  const bh = 23;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 8;
  roundRect(ctx, px - bw / 2, py - bh / 2, bw, bh, 12);
  ctx.fillStyle = "rgba(7,11,20,0.8)";
  ctx.fill();
  ctx.restore();
  roundRect(ctx, px - bw / 2, py - bh / 2, bw, bh, 12);
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, px, py + 1);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/** Výrazný štítok pre hlavné dve lokality. */
function drawHeroLabel(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  station: WindowStation,
  color: string,
) {
  const value = `${station.temp.toFixed(1)} °C`;
  ctx.font = `900 40px ${FONT}`;
  const valueW = ctx.measureText(value).width;
  ctx.font = `700 18px ${FONT}`;
  const nameW = ctx.measureText(station.name).width;
  const bw = Math.max(valueW, nameW) + 44;
  const bh = 92;
  const x = Math.min(Math.max(px - bw / 2, 56), W - 56 - bw);
  const y = py - bh - 22;

  // spojnica na bod stanice
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px, y + bh);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, 8, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 26;
  roundRect(ctx, x, y, bw, bh, 18);
  ctx.fillStyle = "rgba(7,11,20,0.92)";
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, bw, bh, 18);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.font = `900 40px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(value, x + bw / 2, y + 50);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText(station.name, x + bw / 2, y + 76);
  ctx.textAlign = "left";
}

function drawHeroCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  station: WindowStation,
) {
  const color = tempColor(station.temp);
  drawGlassPanel(ctx, x, y, w, h, 18, { accent: color });
  ctx.fillStyle = color;
  ctx.font = `800 14px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.letterSpacing = "1.5px";
  ctx.fillText(label.toUpperCase(), x + 26, y + 34);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 54px ${FONT}`;
  ctx.fillText(`${station.temp.toFixed(1)} °C`, x + 26, y + 90);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(station.name, x + 26, y + 122);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(`o ${fmtTime(station.time)}`, x + 26, y + 146);
}

/** PNG grafika s nočnými minimami alebo dennými maximami. */
export async function renderTempWindowImage(data: WindowExtremes): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  const night = data.mode === "night";
  drawHeader(ctx, logo, night ? "Nočné teploty" : "Denné teploty");

  const sorted = [...data.stations].sort((a, b) => b.temp - a.temp);
  const warmest = sorted[0];
  const coldest = sorted[sorted.length - 1];
  const accent = night ? "#38bdf8" : "#fb923c";

  drawTitle(
    ctx,
    night ? "Nočné minimá" : "Denné maximá",
    `${fmtDate(data.from)} ${fmtTime(data.from)} – ${fmtDate(data.to)} ${fmtTime(data.to)} · ${data.stations.length} staníc`,
    accent,
  );

  const mapBox = { x: 48, y: 200, w: W - 96, h: 620 };

  // okresy oboch extrémov zvýrazníme farbou podľa teploty
  const heroList = [warmest, coldest].filter(Boolean) as WindowStation[];
  const heroOkres = new Map<string, string>();
  for (const s of heroList) {
    if (s.lat == null || s.lon == null) continue;
    const feature = geo.features.find((f) => featureContains(f, s.lon as number, s.lat as number));
    const name = (feature?.properties as { name?: string } | null)?.name;
    if (name) heroOkres.set(name, tempColor(s.temp));
  }

  const project = await drawBaseMap(
    ctx,
    geo,
    mapBox,
    (name) => heroOkres.get(name) ?? PALETTE.land,
    { glow: (name) => heroOkres.get(name) ?? null },
  );

  const withCoords = data.stations.filter((s) => s.lat != null && s.lon != null);
  const heroes = heroList;
  const placed: Array<{ x: number; y: number }> = [];

  // najprv rezervujeme miesto pre hlavné dve lokality
  for (const s of heroes) {
    if (s.lat == null || s.lon == null) continue;
    const [px, py] = project(s.lon, s.lat);
    placed.push({ x: px, y: py });
  }

  for (const s of withCoords) {
    if (heroes.includes(s)) continue;
    const [px, py] = project(s.lon as number, s.lat as number);
    if (placed.some((p) => Math.abs(p.x - px) < 50 && Math.abs(p.y - py) < 22)) continue;
    placed.push({ x: px, y: py });
    drawSmallLabel(ctx, px, py, s.temp);
  }

  for (const s of heroes) {
    if (s.lat == null || s.lon == null) continue;
    const [px, py] = project(s.lon, s.lat);
    drawHeroLabel(ctx, px, py, s, tempColor(s.temp));
  }

  const cardY = mapBox.y + mapBox.h + 32;
  const cardW = (W - 96 - 20) / 2;
  const cardH = 172;
  if (coldest) {
    drawHeroCard(
      ctx,
      48,
      cardY,
      cardW,
      cardH,
      night ? "Najchladnejšie v noci" : "Najnižšie denné maximum",
      coldest,
    );
  }
  if (warmest && warmest !== coldest) {
    drawHeroCard(
      ctx,
      48 + cardW + 20,
      cardY,
      cardW,
      cardH,
      night ? "Najteplejšie v noci" : "Najvyššia denná teplota",
      warmest,
    );
  }

  drawFooter(ctx, "Dáta: SHMÚ open data");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function tempWindowFilename(mode: "night" | "day"): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-${mode === "night" ? "nocne-minima" : "denne-maxima"}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.png`;
}
