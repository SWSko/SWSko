import { finishMap } from "@/lib/export-view";
import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { toKmh } from "@/lib/wind-constants";
import { drawDirArrow } from "@/lib/wind-dir";
import { gustTime, windowLabel, type WindWindow } from "@/lib/wind-window";
import type { StationDayGust } from "@/lib/wind-day.functions";
import {
  beaufortColor,
  drawBeaufortBar,
  drawTopCard,
  drawWarnPill,
  isMountainStation,
  stationPlace,
  STRONG_WIND_KMH,
} from "@/lib/wind-hour-common";

const W = 1200;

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

/**
 * PNG grafika s maximálnymi nárazmi vetra — rovnaký vzhľad pre hodinový
 * prehľad aj denné maximá: čísla v Beaufortových farbách, stupnica, TOP 5.
 */
export async function renderWindDayImage(
  day: string,
  stations: StationDayGust[],
  mode: "day" | "hour" | WindWindow = "day",
): Promise<ReportImageResult> {
  const hour = mode === "hour";
  const range = typeof mode === "object" ? mode : null;
  const title = range
    ? `Najvyšší náraz za ${range.hours} hodín`
    : hour
      ? "Najvyšší náraz za hodinu"
      : "Najvyšší náraz dňa";
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  drawHeader(
    ctx,
    logo,
    range
      ? `Nárazy vetra za posledných ${range.hours} hodín`
      : hour
        ? "Nárazy vetra za poslednú hodinu"
        : "Maximálne nárazy vetra dňa",
  );

  const sorted = [...stations].sort((a, b) => b.gust - a.gust);
  const top = sorted[0];
  const topKmh = top ? toKmh(top.gust) : 0;
  const now = new Date();
  drawTitle(
    ctx,
    title,
    top
      ? hour
        ? `${timeLabel(new Date(now.getTime() - 3600_000).toISOString())}–${timeLabel(now.toISOString())} · najsilnejší náraz ${topKmh} km/h (${top.name})`
        : `${range ? windowLabel(range) : dayLabel(day)} · najsilnejší náraz ${topKmh} km/h (${top.name})`
      : dayLabel(day),
    top ? beaufortColor(topKmh) : PALETTE.accent,
  );

  if (top && topKmh >= STRONG_WIND_KMH) {
    ctx.font = "900 46px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.letterSpacing = "-1px";
    const tw = ctx.measureText(title.toUpperCase()).width;
    ctx.letterSpacing = "0px";
    drawWarnPill(ctx, 70 + tw + 18, 116);
  }

  const mapBox = { x: 48, y: 196, w: W - 96, h: 620 };
  const project = await drawBaseMap(ctx, geo, mapBox, () => PALETTE.land);

  const placed = sorted
    .filter((s) => s.lat != null && s.lon != null)
    .map((s) => {
      const [px, py] = project(s.lon as number, s.lat as number);
      return { ...s, px, py };
    });
  const visible = declutter(placed, 25);

  for (const s of visible) {
    const kmh = toKmh(s.gust);
    const color = beaufortColor(kmh);
    const r = 12;

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(s.px, s.py, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.text;
    ctx.font = "800 13px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(kmh), s.px, s.py + 1);
    if (s.windDir != null) drawDirArrow(ctx, s.px + 14, s.py - 12, s.windDir, color, 6);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  finishMap(ctx);
  drawBeaufortBar(ctx, 48, mapBox.y + mapBox.h + 14, W - 96);

  let y = mapBox.y + mapBox.h + 100;
  ctx.fillStyle = PALETTE.text;
  ctx.font = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    stations.length
      ? `TOP 5 mimo horských staníc · ${stations.length} staníc (na mape ${visible.length})`
      : hour
        ? "Za poslednú hodinu nemáme merania vetra"
        : "Pre zvolený deň nemáme merania vetra",
    48,
    y,
  );
  y += 26;

  const cardW = 352;
  const cardH = 60;
  const gap = 16;
  let cx = 48;
  const cards = sorted.filter((s) => !isMountainStation(s.name)).slice(0, 5);
  for (const [i, s] of cards.entries()) {
    if (cx + cardW > W - 48 && i > 0) {
      cx = 48;
      y += cardH + gap;
    }
    drawTopCard(
      ctx,
      cx,
      y,
      cardW,
      cardH,
      stationPlace(geo, s.name, s.lon, s.lat),
      `${toKmh(s.gust)} km/h · ${range ? gustTime(s.time, range) : timeLabel(s.time)}`,
      toKmh(s.gust),
    );
    cx += cardW + gap;
  }

  drawFooter(ctx, "Dáta: SHMÚ open data");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}
