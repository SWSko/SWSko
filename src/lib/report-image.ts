import type { Feature, FeatureCollection, Position } from "geojson";
import type { Report } from "@/lib/reports.functions";
import { styleForJav } from "@/lib/jav-style";
import logoAsset from "@/assets/logo.png.asset.json";

const W = 1200;
const H = 1200;
const SCALE = 2;

const BG = "#0b1220";
const PANEL = "#111c2e";
const BASE_DISTRICT = "#243244";
const TEXT = "#e6edf7";
const MUTED = "#93a4bd";

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function polygonsOf(feature: Feature): Position[][] {
  const g = feature.geometry;
  if (g.type === "Polygon") return g.coordinates as Position[][];
  if (g.type === "MultiPolygon") return (g.coordinates as Position[][][]).flat();
  return [];
}

export type Projection = (lon: number, lat: number) => [number, number];

export function makeProjection(
  geo: FeatureCollection,
  box: { x: number; y: number; w: number; h: number },
): Projection {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const f of geo.features) {
    for (const ring of polygonsOf(f)) {
      for (const [lon, lat] of ring as [number, number][]) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }
  const latRad = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const kx = Math.cos(latRad);
  const spanX = (maxLon - minLon) * kx;
  const spanY = maxLat - minLat;
  const scale = Math.min(box.w / spanX, box.h / spanY);
  const offX = box.x + (box.w - spanX * scale) / 2;
  const offY = box.y + (box.h - spanY * scale) / 2;
  return (lon, lat) => [
    offX + (lon - minLon) * kx * scale,
    offY + (maxLat - lat) * scale,
  ];
}

function drawWrapped(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.split(" ");
  let line = "";
  let lines = 0;
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      if (lines === maxLines - 1) {
        ctx.fillText(`${line} …`, x, cy);
        return cy + lineHeight;
      }
      ctx.fillText(line, x, cy);
      cy += lineHeight;
      lines++;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, cy);
    cy += lineHeight;
  }
  return cy;
}

export type ReportImageResult = { dataUrl: string; blob: Blob };

/** Vygeneruje zdieľateľný PNG prehľad hlásení (1200x1200) pre sociálne siete. */
export async function renderReportsImage(reports: Report[]): Promise<ReportImageResult> {
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");
  ctx.scale(SCALE, SCALE);

  // pozadie
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#0a1120");
  bgGrad.addColorStop(1, BG);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const now = new Date();
  const dateStr = now.toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeStr = now.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });

  // ---- hlavička ----
  const [logo, geoRes] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  if (logo) {
    const size = 84;
    ctx.drawImage(logo, 48, 40, size, size);
  }
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = TEXT;
  ctx.font = "700 38px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("SEVERE WEATHER SLOVAKIA", 150, 78);
  ctx.fillStyle = MUTED;
  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("Prehľad aktuálnych hlásení", 150, 110);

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

  // ---- agregácie ----
  const byType = new Map<string, number>();
  const byOkres = new Map<string, { count: number; typ: string }>();
  const reportsByOkresKey = new Map<string, Report[]>();
  for (const r of reports) {
    byType.set(r.typ_javu, (byType.get(r.typ_javu) ?? 0) + 1);
    if (r.okres) {
      const prev = byOkres.get(r.okres);
      byOkres.set(r.okres, { count: (prev?.count ?? 0) + 1, typ: prev?.typ ?? r.typ_javu });
      const key = normalize(r.okres);
      const arr = reportsByOkresKey.get(key) ?? [];
      arr.push(r);
      reportsByOkresKey.set(key, arr);
    }
  }
  const typeList = [...byType.entries()].sort((a, b) => b[1] - a[1]);
  const okresList = [...byOkres.entries()].sort((a, b) => b[1].count - a[1].count);
  const dominant = typeList[0];

  // ---- mapa ----
  const mapBox = { x: 48, y: 172, w: W - 96, h: 580 };
  ctx.fillStyle = PANEL;
  roundRect(ctx, mapBox.x, mapBox.y, mapBox.w, mapBox.h, 20);
  ctx.fill();

  const project = makeProjection(geoRes, {
    x: mapBox.x + 16,
    y: mapBox.y + 16,
    w: mapBox.w - 32,
    h: mapBox.h - 32,
  });

  for (const f of geoRes.features) {
    const name = (f.properties as { name?: string } | null)?.name ?? "";
    const list = reportsByOkresKey.get(normalize(name)) ?? [];
    ctx.beginPath();
    for (const ring of polygonsOf(f)) {
      ring.forEach(([lon, lat], i) => {
        const [px, py] = project(lon as number, lat as number);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    }
    ctx.fillStyle = list.length ? styleForJav(list[0].typ_javu).color : BASE_DISTRICT;
    ctx.globalAlpha = list.length ? 0.9 : 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // značky s presnou polohou
  for (const r of reports) {
    if (r.lat == null || r.lon == null) continue;
    const [px, py] = project(Number(r.lon), Number(r.lat));
    const { color } = styleForJav(r.typ_javu);
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  }

  // ---- prevládajúci jav ----
  const domY = mapBox.y + mapBox.h + 24;
  ctx.fillStyle = PANEL;
  roundRect(ctx, 48, domY, W - 96, 84, 16);
  ctx.fill();
  const domColor = dominant ? styleForJav(dominant[0]).color : MUTED;
  ctx.fillStyle = domColor;
  roundRect(ctx, 48, domY, 8, 84, 4);
  ctx.fill();
  ctx.fillStyle = MUTED;
  ctx.font = "600 18px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("PREVLÁDAJÚCI JAV", 80, domY + 32);
  ctx.fillStyle = TEXT;
  ctx.font = "700 34px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    dominant ? `${dominant[0]} — ${dominant[1]} z ${reports.length}` : "Žiadne hlásenia",
    80,
    domY + 68,
  );

  // ---- štatistiky ----
  let y = domY + 84 + 34;
  ctx.fillStyle = TEXT;
  ctx.font = "700 30px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    `${reports.length} ${reports.length === 1 ? "hlásenie" : reports.length >= 2 && reports.length <= 4 ? "hlásenia" : "hlásení"} za posledných 45 minút`,
    48,
    y,
  );
  y += 34;

  // chipy podľa typu javu
  ctx.font = "600 20px system-ui, -apple-system, Segoe UI, sans-serif";
  let cx = 48;
  for (const [typ, count] of typeList.slice(0, 8)) {
    const label = `${typ}  ${count}`;
    const wChip = ctx.measureText(label).width + 46;
    if (cx + wChip > W - 48) {
      cx = 48;
      y += 44;
    }
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, cx, y, wChip, 36, 18);
    ctx.fill();
    ctx.fillStyle = styleForJav(typ).color;
    ctx.beginPath();
    ctx.arc(cx + 18, y + 18, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = TEXT;
    ctx.fillText(label, cx + 32, y + 25);
    cx += wChip + 12;
  }
  y += 62;

  // okresy
  ctx.fillStyle = MUTED;
  ctx.font = "600 18px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("OKRESY S HLÁSENIAMI", 48, y);
  y += 30;
  ctx.fillStyle = TEXT;
  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  const okresText = okresList.length
    ? okresList.map(([name, v]) => `${name} (${v.count})`).join(" · ")
    : "Zatiaľ bez priradeného okresu.";
  drawWrapped(ctx, okresText, 48, y, W - 96, 30, 3);

  // ---- pätička ----
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(0, H - 76, W, 76);
  ctx.fillStyle = MUTED;
  ctx.font = "600 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("swsko.sk  ·  info@swsko.sk", 48, H - 30);
  ctx.textAlign = "right";
  ctx.fillText("Severe Weather Slovakia", W - 48, H - 30);
  ctx.textAlign = "left";

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function reportsImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-hlasenia-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}