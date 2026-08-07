import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  loadImage,
  makeProjection,
  polygonsOf,
  roundRect,
  type ReportImageResult,
} from "@/lib/report-image";
import { compassLabel, type StormCell } from "@/lib/storm-cells";

const W = 1200;
const H = 1200;
const SCALE = 2;

const BG = "#0b1220";
const PANEL = "#111c2e";
const BASE_DISTRICT = "#243244";
const TEXT = "#e6edf7";
const MUTED = "#93a4bd";
const STORM = "#f59e0b";

export type LightningImageInput = {
  cells: StormCell[];
  strikes: { lat: number; lon: number; time: number }[];
  windowMinutes: number;
};

/** Vygeneruje zdieľateľnú PNG grafiku s búrkovými bunkami a smerom pohybu. */
export async function renderLightningImage({
  cells,
  strikes,
  windowMinutes,
}: LightningImageInput): Promise<ReportImageResult> {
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
  ctx.fillText("Búrkové bunky a smer pohybu", 150, 110);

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

  // ---- mapa ----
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

  // búrkové bunky
  cells.forEach((cell, idx) => {
    const pts = cell.hull.length >= 3 ? cell.hull : [];
    ctx.beginPath();
    if (pts.length) {
      pts.forEach(([lat, lon], i) => {
        const [px, py] = project(lon, lat);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    } else {
      const [cxp, cyp] = project(cell.center[1], cell.center[0]);
      ctx.arc(cxp, cyp, 16, 0, Math.PI * 2);
    }
    ctx.fillStyle = STORM;
    ctx.globalAlpha = 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // šípka smeru
    if (cell.arrowTo) {
      const [fx, fy] = project(cell.center[1], cell.center[0]);
      const [tx, ty] = project(cell.arrowTo[1], cell.arrowTo[0]);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      const ang = Math.atan2(ty - fy, tx - fx);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 14 * Math.cos(ang - 0.4), ty - 14 * Math.sin(ang - 0.4));
      ctx.lineTo(tx - 14 * Math.cos(ang + 0.4), ty - 14 * Math.sin(ang + 0.4));
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }

    // číslo bunky
    const [lx, ly] = project(cell.center[1], cell.center[0]);
    ctx.fillStyle = "#0b1220";
    ctx.beginPath();
    ctx.arc(lx, ly, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fde68a";
    ctx.font = "700 18px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(idx + 1), lx, ly + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  });

  // jednotlivé výboje
  for (const s of strikes) {
    const [px, py] = project(s.lon, s.lat);
    ctx.beginPath();
    ctx.arc(px, py, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
  }

  // ---- súhrn ----
  let y = mapBox.y + mapBox.h + 52;
  ctx.fillStyle = TEXT;
  ctx.font = "700 32px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    `${strikes.length} výbojov za posledných ${windowMinutes} minút · ${cells.length} ${cells.length === 1 ? "búrková bunka" : cells.length >= 2 && cells.length <= 4 ? "búrkové bunky" : "búrkových buniek"}`,
    48,
    y,
  );
  y += 40;

  ctx.font = "500 24px system-ui, -apple-system, Segoe UI, sans-serif";
  if (cells.length) {
    for (const [i, cell] of cells.slice(0, 5).entries()) {
      ctx.fillStyle = STORM;
      ctx.beginPath();
      ctx.arc(58, y - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = TEXT;
      const dir =
        cell.bearing != null
          ? `postupuje na ${compassLabel(cell.bearing)}${cell.speedKmh ? ` (~${Math.round(cell.speedKmh)} km/h)` : ""}`
          : "smer zatiaľ neurčený";
      ctx.fillText(`${i + 1}. ${cell.count} výbojov · ${dir}`, 78, y);
      y += 36;
    }
  } else {
    ctx.fillStyle = MUTED;
    ctx.fillText("Momentálne nie sú nad Slovenskom zaznamenané búrkové bunky.", 48, y);
  }

  // ---- pätička ----
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(0, H - 76, W, 76);
  ctx.fillStyle = MUTED;
  ctx.font = "600 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("swsko.sk  ·  info@swsko.sk", 48, H - 30);
  ctx.textAlign = "right";
  ctx.fillText("Dáta: Blitzortung.org", W - 48, H - 30);
  ctx.textAlign = "left";

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function lightningImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-blesky-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}