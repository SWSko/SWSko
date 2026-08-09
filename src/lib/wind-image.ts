import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  loadImage,
  makeProjection,
  polygonsOf,
  roundRect,
  type ReportImageResult,
} from "@/lib/report-image";
import { WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import type { WindGust } from "@/lib/wind.functions";

const W = 1200;
const H = 1200;
const SCALE = 2;

const BG = "#0b1220";
const PANEL = "#111c2e";
const BASE_DISTRICT = "#243244";
const TEXT = "#e6edf7";
const MUTED = "#93a4bd";

/** Zdieľateľná PNG grafika s nameranými nárazmi vetra. */
export async function renderWindImage(gusts: WindGust[]): Promise<ReportImageResult> {
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");
  ctx.scale(SCALE, SCALE);

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#0a1120");
  grad.addColorStop(1, BG);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const now = new Date();
  const dateStr = now.toLocaleDateString("sk-SK", { day: "numeric", month: "long", year: "numeric" });
  const timeStr = now.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });

  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  if (logo) ctx.drawImage(logo, 48, 40, 84, 84);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = TEXT;
  ctx.font = "700 38px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("SEVERE WEATHER SLOVAKIA", 150, 78);
  ctx.fillStyle = MUTED;
  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("Namerané nárazy vetra", 150, 110);

  ctx.textAlign = "right";
  ctx.fillStyle = TEXT;
  ctx.font = "600 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(dateStr, W - 48, 78);
  ctx.font = "700 34px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(timeStr, W - 48, 114);
  ctx.textAlign = "left";

  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 146);
  ctx.lineTo(W - 48, 146);
  ctx.stroke();

  const mapBox = { x: 48, y: 172, w: W - 96, h: 620 };
  ctx.fillStyle = PANEL;
  roundRect(ctx, mapBox.x, mapBox.y, mapBox.w, mapBox.h, 20);
  ctx.fill();

  const project = makeProjection(geo, {
    x: mapBox.x + 16,
    y: mapBox.y + 16,
    w: mapBox.w - 32,
    h: mapBox.h - 32,
  });

  for (const f of geo.features) {
    ctx.beginPath();
    for (const ring of polygonsOf(f)) {
      ring.forEach(([lon, lat], i) => {
        const [px, py] = project(lon as number, lat as number);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    }
    ctx.fillStyle = BASE_DISTRICT;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  for (const g of gusts) {
    const level = windLevel(g.gust);
    if (level === "none") continue;
    const color = WIND_LEVEL_COLOR[level];
    const [px, py] = project(g.lon, g.lat);
    const r = 10 + Math.min(18, (g.gust - 12) * 1.4);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = TEXT;
    ctx.font = "700 16px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(toKmh(g.gust)), px, py + 5);
    ctx.textAlign = "left";
  }

  let y = mapBox.y + mapBox.h + 52;
  ctx.fillStyle = TEXT;
  ctx.font = "700 32px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    gusts.length
      ? `${gusts.length} staníc s nárazmi nad 54 km/h za poslednú hodinu`
      : "Za poslednú hodinu bez výrazných nárazov vetra",
    48,
    y,
  );
  y += 40;

  ctx.font = "500 24px system-ui, -apple-system, Segoe UI, sans-serif";
  for (const g of [...gusts].sort((a, b) => b.gust - a.gust).slice(0, 6)) {
    const level = windLevel(g.gust);
    ctx.fillStyle = level === "none" ? MUTED : WIND_LEVEL_COLOR[level];
    ctx.beginPath();
    ctx.arc(58, y - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = TEXT;
    ctx.fillText(
      `${g.name}${g.okres ? ` (okres ${g.okres})` : ""} · ${toKmh(g.gust)} km/h`,
      78,
      y,
    );
    y += 36;
  }

  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(0, H - 76, W, 76);
  ctx.fillStyle = MUTED;
  ctx.font = "600 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("swsko.sk  ·  info@swsko.sk", 48, H - 30);
  ctx.textAlign = "right";
  ctx.fillText("Dáta: SHMÚ open data", W - 48, H - 30);
  ctx.textAlign = "left";

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function windImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-vietor-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}