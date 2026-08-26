import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawChip,
  drawFooter,
  drawHeader,
  drawSectionTitle,
  drawStatCard,
  drawTitle,
  drawWrapped,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { districtCenter } from "@/lib/district-centers";
import { tempColor } from "@/lib/temperature-image";
import {
  FORECAST_ICON_COLORS,
  FORECAST_ICON_LABELS,
  type ForecastIconKind,
  type ForecastImageInput,
} from "@/lib/forecast-image.types";

const W = 1200;
const H = 1200;
const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";

function drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4));
    ctx.lineTo(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10));
    ctx.stroke();
  }
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  color: string,
) {
  const r = w / 4;
  ctx.beginPath();
  ctx.arc(x - r, y, r * 0.85, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(x - r * 0.2, y - r * 0.7, r, Math.PI, Math.PI * 1.85);
  ctx.arc(x + r, y - r * 0.1, r * 0.9, Math.PI * 1.4, Math.PI * 0.5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawDrops(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  count: number,
  color: string,
  dashed = false,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const dx = x - 12 + i * 12;
    ctx.beginPath();
    ctx.moveTo(dx, y);
    ctx.lineTo(dx - 3, y + (dashed ? 7 : 12));
    ctx.stroke();
  }
  ctx.lineCap = "butt";
}

/** Vektorová ikona počasia – bez externých assetov, funguje aj na serveri. */
export function drawWeatherIcon(
  ctx: CanvasRenderingContext2D,
  kind: ForecastIconKind,
  x: number,
  y: number,
) {
  const color = FORECAST_ICON_COLORS[kind];
  ctx.save();
  switch (kind) {
    case "jasno":
      drawSun(ctx, x, y, 12, color);
      break;
    case "polojasno":
      drawSun(ctx, x + 8, y - 8, 9, FORECAST_ICON_COLORS.jasno);
      drawCloud(ctx, x - 2, y + 4, 34, "#cbd5e1");
      break;
    case "oblacno":
      drawCloud(ctx, x, y, 38, color);
      break;
    case "dazd":
      drawCloud(ctx, x, y - 5, 36, "#cbd5e1");
      drawDrops(ctx, x, y + 9, 3, color);
      break;
    case "prehanky":
      drawSun(ctx, x + 10, y - 12, 7, FORECAST_ICON_COLORS.jasno);
      drawCloud(ctx, x - 2, y - 4, 32, "#cbd5e1");
      drawDrops(ctx, x - 2, y + 8, 3, color, true);
      break;
    case "burky": {
      drawCloud(ctx, x, y - 6, 38, "#94a3b8");
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 4);
      ctx.lineTo(x - 8, y + 20);
      ctx.lineTo(x, y + 20);
      ctx.lineTo(x - 4, y + 34);
      ctx.lineTo(x + 12, y + 14);
      ctx.lineTo(x + 3, y + 14);
      ctx.lineTo(x + 10, y + 4);
      ctx.closePath();
      ctx.fillStyle = "#fde047";
      ctx.save();
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.restore();
      break;
    }
    case "snezenie":
      drawCloud(ctx, x, y - 5, 36, "#cbd5e1");
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        const cx = x - 12 + i * 12;
        const cy = y + 14;
        for (let a = 0; a < 3; a++) {
          const ang = (Math.PI / 3) * a;
          ctx.beginPath();
          ctx.moveTo(cx - Math.cos(ang) * 5, cy - Math.sin(ang) * 5);
          ctx.lineTo(cx + Math.cos(ang) * 5, cy + Math.sin(ang) * 5);
          ctx.stroke();
        }
      }
      break;
    case "hmla":
      drawCloud(ctx, x, y - 8, 34, "#94a3b8");
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x - 16, y + 8 + i * 8);
        ctx.lineTo(x + 16 - i * 4, y + 8 + i * 8);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
      break;
  }
  ctx.restore();
}

function dateLabel(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("sk-SK", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

/** Branded PNG grafika ručne zadanej predpovede (1200 × 1200). */
export async function renderForecastImage(
  input: ForecastImageInput,
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  drawHeader(ctx, logo, "Predpoveď počasia");
  drawTitle(
    ctx,
    input.title || "Predpoveď počasia",
    dateLabel(input.validDate),
    PALETTE.accent,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 600 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  // ikony počasia v ťažiskách okresov (bez prekrývania)
  const placed: Array<{ x: number; y: number }> = [];
  for (const icon of input.icons) {
    const center = districtCenter(icon.district);
    if (!center) continue;
    const [px, py] = project(center.lon, center.lat);
    if (placed.some((p) => Math.abs(p.x - px) < 40 && Math.abs(p.y - py) < 36)) continue;
    placed.push({ x: px, y: py });

    drawWeatherIcon(ctx, icon.kind, px, py - 4);

    if (typeof icon.temp === "number" && Number.isFinite(icon.temp)) {
      const hasRange = typeof icon.tempTo === "number" && Number.isFinite(icon.tempTo);
      const label = hasRange
        ? `${icon.temp.toFixed(0)}–${icon.tempTo!.toFixed(0)}°`
        : `${icon.temp.toFixed(0)}°`;
      ctx.font = `800 16px ${FONT}`;
      const tw = ctx.measureText(label).width;
      const bw = tw + 14;
      const bh = 23;
      const by = py + 24;
      ctx.beginPath();
      ctx.roundRect(px - bw / 2, by - bh / 2, bw, bh, 12);
      ctx.fillStyle = "rgba(7,11,20,0.85)";
      ctx.fill();
      ctx.strokeStyle = tempColor(icon.temp);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = tempColor(icon.temp);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, px, by + 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }
  }

  // legenda použitých javov
  const kinds = [...new Set(input.icons.map((i) => i.kind))];
  let lx = 48;
  const ly = mapBox.y + mapBox.h + 20;
  for (const k of kinds) {
    const w = drawChip(ctx, lx, ly, FORECAST_ICON_LABELS[k], FORECAST_ICON_COLORS[k]);
    lx += w + 10;
    if (lx > W - 200) break;
  }

  // karty s teplotami a vetrom
  const cardY = ly + (kinds.length ? 60 : 0);
  const cardW = (W - 96 - 32) / 3;
  const cardH = 74;
  drawStatCard(
    ctx,
    48,
    cardY,
    cardW,
    cardH,
    "Najnižšia teplota",
    typeof input.tempMin === "number" ? `${input.tempMin} °C` : "—",
    typeof input.tempMin === "number" ? tempColor(input.tempMin) : PALETTE.muted,
  );
  drawStatCard(
    ctx,
    48 + cardW + 16,
    cardY,
    cardW,
    cardH,
    "Najvyššia teplota",
    typeof input.tempMax === "number" ? `${input.tempMax} °C` : "—",
    typeof input.tempMax === "number" ? tempColor(input.tempMax) : PALETTE.muted,
  );
  const windValue =
    typeof input.windSpeed === "number"
      ? `${input.windSpeed} km/h${typeof input.windGust === "number" ? ` · ${input.windGust}` : ""}`
      : "—";
  drawStatCard(
    ctx,
    48 + (cardW + 16) * 2,
    cardY,
    cardW,
    cardH,
    input.windDir ? `Vietor · ${input.windDir}` : "Vietor / nárazy",
    windValue,
    "#5dade2",
  );

  // sprievodný text
  const text = input.text.trim();
  if (text) {
    const ty = cardY + cardH + 42;
    drawSectionTitle(ctx, "Sprievodný text", 48, ty - 18);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 21px ${FONT}`;
    ctx.textBaseline = "alphabetic";
    drawWrapped(ctx, text, 48, ty + 12, W - 96, 29, 3);
  }

  drawFooter(ctx, "Predpoveď: tím SWS");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function forecastImageFilename(validDate: string): string {
  const day = validDate.replaceAll("-", "");
  return `sws-predpoved-${day || "dnes"}.png`;
}
