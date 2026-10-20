import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawFooter,
  drawHeader,
  drawStatCard,
  drawTitle,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { toKmh } from "@/lib/wind-constants";
import type { StationDayGust } from "@/lib/wind-day.functions";
import { isExcludedFromTemp } from "@/lib/shmu-stations";

const W = 1200;

/** Farebná škála podľa nárazu vetra (km/h). */
function gustColor(kmh: number): string {
  if (kmh >= 90) return "#ef4444";
  if (kmh >= 70) return "#fb923c";
  if (kmh >= 54) return "#fbbf24";
  if (kmh >= 40) return "#38bdf8";
  return "#64748b";
}

/** Beaufortova stupnica (km/h) — horná hranica, farba, stupeň. */
const BEAUFORT: Array<[number, string, string]> = [
  [20, "#94a3b8", "0–3"],
  [29, "#5eead4", "4"],
  [39, "#4ade80", "5"],
  [50, "#a3e635", "6"],
  [62, "#facc15", "7"],
  [75, "#fb923c", "8"],
  [89, "#f97316", "9"],
  [103, "#ef4444", "10"],
  [118, "#db2777", "11"],
  [Infinity, "#a855f7", "12"],
];
function beaufortColor(kmh: number): string {
  return BEAUFORT.find(([max]) => kmh < max)![1];
}

function dayLabel(day: string): string {
  return new Intl.DateTimeFormat("sk-SK", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${day}T12:00:00Z`));
}

function timeLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleTimeString("sk-SK", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bratislava",
      });
}

/**
 * Prehľadný výber staníc: od najsilnejšieho nárazu, ďalšia stanica sa zobrazí
 * len ak je dosť ďaleko od už vykreslených — pokrytie ostáva celoplošné,
 * v husto pokrytých oblastiach ostanú len najsilnejšie nárazy.
 */
function declutter(
  points: Array<StationDayGust & { px: number; py: number }>,
  minDist: number,
): Array<StationDayGust & { px: number; py: number }> {
  const kept: Array<StationDayGust & { px: number; py: number }> = [];
  for (const p of points) {
    const clash = kept.some((k) => Math.hypot(k.px - p.px, k.py - p.py) < minDist);
    if (!clash) kept.push(p);
  }
  return kept;
}

/** PNG grafika s maximálnymi nárazmi vetra na staniciach za deň. */
export async function renderWindDayImage(
  day: string,
  stations: StationDayGust[],
  mode: "day" | "hour" = "day",
): Promise<ReportImageResult> {
  const hour = mode === "hour";
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  drawHeader(ctx, logo, hour ? "Nárazy vetra za poslednú hodinu" : "Maximálne nárazy vetra");

  const sorted = [...stations].sort((a, b) => b.gust - a.gust);
  const top = sorted[0];
  drawTitle(
    ctx,
    hour ? "Najvyšší náraz za hodinu" : "Denné maximá vetra",
    top
      ? `${hour ? `${timeLabel(new Date(Date.now() - 3600_000).toISOString())}–${timeLabel(new Date().toISOString())}` : dayLabel(day)} · najsilnejší náraz ${toKmh(top.gust)} km/h (${top.name})`
      : dayLabel(day),
    top ? (hour ? beaufortColor : gustColor)(toKmh(top.gust)) : PALETTE.accent,
  );

  const mapBox = { x: 48, y: 196, w: W - 96, h: 620 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  const placed = sorted
    .filter((s) => s.lat != null && s.lon != null)
    .map((s) => {
      const [px, py] = project(s.lon as number, s.lat as number);
      return { ...s, px, py };
    });
  const visible = declutter(placed, hour ? 31 : 62);

  for (const s of visible) {
    const kmh = toKmh(s.gust);
    const color = hour ? beaufortColor(kmh) : gustColor(kmh);
    const r = hour ? 14 : 15 + Math.min(12, kmh / 10);

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(s.px, s.py, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = hour ? 0.55 : 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.text;
    ctx.font = hour ? "800 14px system-ui, -apple-system, Segoe UI, sans-serif" : "800 17px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(kmh), s.px, s.py + 1);

    if (hour) {
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      continue;
    }
    // názov stanice na tmavom štítku, aby bol dobre čitateľný aj nad mapou
    ctx.font = "700 14px system-ui, -apple-system, Segoe UI, sans-serif";
    const label = s.name;
    const tw = ctx.measureText(label).width;
    const padX = 7;
    const bw = tw + padX * 2;
    const bh = 20;
    const bx = s.px - bw / 2;
    const by = s.py + r + 4;
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = "#0b1220";
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(label, s.px, by + bh / 2 + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  if (hour) {
    // legenda Beaufortovej stupnice v ľavom dolnom rohu mapy
    const lx = mapBox.x + mapBox.w - 190;
    let ly = mapBox.y + mapBox.h - 12 - BEAUFORT.length * 22 - 24;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#0b1220";
    ctx.beginPath();
    ctx.roundRect(lx, ly, 178, BEAUFORT.length * 22 + 30, 10);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = "700 14px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("Beaufort · km/h", lx + 10, ly + 20);
    ly += 30;
    let lo = 0;
    for (const [max, color, b] of BEAUFORT) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(lx + 18, ly + 9, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 13px system-ui, -apple-system, Segoe UI, sans-serif";
      ctx.fillText(`${b}  ${max === Infinity ? `≥ ${lo}` : `${lo}–${max - 1}`}`, lx + 32, ly + 14);
      lo = max;
      ly += 22;
    }
  }

  let y = mapBox.y + mapBox.h + 42;
  ctx.fillStyle = PALETTE.text;
  ctx.font = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    hour
      ? `TOP 5 mimo horských staníc · ${stations.length} staníc (na mape ${visible.length})`
      : stations.length
      ? `Najsilnejšie nárazy dňa · ${stations.length} staníc (zobrazených ${visible.length})`
      : "Pre zvolený deň nemáme merania vetra",
    48,
    y,
  );
  y += 26;

  const cardW = 352;
  const cardH = 60;
  const gap = 16;
  let cx = 48;
  const cards = hour ? sorted.filter((s) => !isExcludedFromTemp(s.name) && !/hoľa|štít/i.test(s.name)).slice(0, 5) : sorted.slice(0, 6);
  for (const [i, s] of cards.entries()) {
    if (cx + cardW > W - 48 && i > 0) {
      cx = 48;
      y += cardH + gap;
    }
    drawStatCard(
      ctx,
      cx,
      y,
      cardW,
      cardH,
      s.name,
      `${toKmh(s.gust)} km/h · ${timeLabel(s.time)}`,
      (hour ? beaufortColor : gustColor)(toKmh(s.gust)),
    );
    cx += cardW + gap;
  }

  drawFooter(ctx, "Dáta: SHMÚ open data");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function windDayImageFilename(day: string): string {
  return `sws-vietor-maxima-${day.replaceAll("-", "")}.png`;
}
