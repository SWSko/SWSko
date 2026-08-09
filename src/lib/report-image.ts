import type { Feature, FeatureCollection, Position } from "geojson";
import type { Report } from "@/lib/reports.functions";
import { styleForJav } from "@/lib/jav-style";
import logoAsset from "@/assets/logo.png.asset.json";

const W = 1200;
const H = 1200;
const SCALE = 2;

export const IMG_W = W;
export const IMG_H = H;
export const IMG_SCALE = SCALE;

export const PALETTE = {
  bg: "#070b14",
  bgMid: "#0b1220",
  bgLight: "#111c2e",
  cloud: "#0f172a",
  cloudLight: "#162032",
  panel: "rgba(15, 23, 42, 0.52)",
  panelBorder: "rgba(255, 255, 255, 0.09)",
  panelHighlight: "rgba(255, 255, 255, 0.04)",
  text: "#f8fafc",
  muted: "#94a3b8",
  subtle: "rgba(148, 163, 184, 0.6)",
  accent: "#5dade2",
} as const;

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
  return (lon, lat) => [offX + (lon - minLon) * kx * scale, offY + (maxLat - lat) * scale];
}

export function drawWrapped(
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

export function createCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");
  ctx.scale(SCALE, SCALE);
  return { canvas, ctx };
}

export function drawAtmosphericBackground(ctx: CanvasRenderingContext2D) {
  drawCloudScape(ctx, W, H);
}

/**
 * Silueta oblakov: vrstvy prekrývajúcich sa kupovitých tvarov s mäkkým
 * presvetlením zhora. Kreslí sa deterministicky, aby export vyzeral vždy rovnako.
 */
export function drawCloudScape(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, "#0d1626");
  base.addColorStop(0.35, "#0a1120");
  base.addColorStop(1, "#04070d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // jemné presvetlenie zhora (svetlo búrky)
  const flash = ctx.createRadialGradient(w * 0.62, -h * 0.12, 0, w * 0.62, -h * 0.12, h * 0.75);
  flash.addColorStop(0, "rgba(93, 173, 226, 0.22)");
  flash.addColorStop(0.5, "rgba(56, 106, 158, 0.08)");
  flash.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = flash;
  ctx.fillRect(0, 0, w, h);

  // vrstvy kupovitých siluet
  const layers = [
    { y: h * 0.2, scale: 1.5, color: "rgba(18, 30, 50, 0.55)", seed: 1 },
    { y: h * 0.34, scale: 1.15, color: "rgba(13, 22, 38, 0.6)", seed: 4 },
    { y: h * 0.78, scale: 1.3, color: "rgba(11, 19, 33, 0.7)", seed: 7 },
    { y: h * 0.95, scale: 1.7, color: "rgba(6, 11, 20, 0.85)", seed: 11 },
  ];
  for (const layer of layers) {
    drawCloudBand(ctx, w, layer.y, layer.scale, layer.color, layer.seed);
  }

  // vinětácia po okrajoch
  const vign = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.78);
  vign.addColorStop(0, "rgba(0,0,0,0)");
  vign.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vign;
  ctx.fillRect(0, 0, w, h);
}

function drawCloudBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  baseY: number,
  scale: number,
  color: string,
  seed: number,
) {
  const rnd = (i: number) => {
    const x = Math.sin(seed * 97.13 + i * 31.7) * 43758.5453;
    return x - Math.floor(x);
  };
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-80, baseY + 200 * scale);
  let x = -80;
  let i = 0;
  while (x < w + 120) {
    const r = (50 + rnd(i) * 95) * scale;
    const lift = (rnd(i + 0.5) - 0.35) * 55 * scale;
    ctx.arc(x + r * 0.8, baseY + lift, r, Math.PI, 0, false);
    x += r * 1.35;
    i++;
  }
  ctx.lineTo(w + 120, baseY + 220 * scale);
  ctx.lineTo(-80, baseY + 220 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawGlassPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  options: { accent?: string } = {},
) {
  // soft shadow
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.restore();

  // inner border
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // subtle top highlight
  const highlight = ctx.createLinearGradient(x, y, x, y + h * 0.45);
  highlight.addColorStop(0, PALETTE.panelHighlight);
  highlight.addColorStop(1, "rgba(255,255,255,0)");
  ctx.save();
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, r - 1);
  ctx.fillStyle = highlight;
  ctx.fill();
  ctx.restore();

  if (options.accent) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x, y, x, y + r, r);
    ctx.lineTo(x, y + h - r);
    ctx.arcTo(x, y + h, x + r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.lineTo(x + r, y);
    ctx.closePath();
    ctx.fillStyle = options.accent;
    ctx.fill();
    ctx.restore();
  }
}

export function drawHeader(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  subtitle: string,
) {
  const logoSize = 56;
  const logoX = 48;
  const logoY = 42;
  if (logo) {
    ctx.save();
    roundRect(ctx, logoX, logoY, logoSize, logoSize, 12);
    ctx.clip();
    ctx.drawImage(logo, logoX, logoY, logoSize, logoSize);
    ctx.restore();
  }

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = PALETTE.text;
  ctx.font = "800 20px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.letterSpacing = "2px";
  ctx.fillText("SEVERE WEATHER SLOVAKIA", logoX + logoSize + 16, logoY + 26);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = "500 15px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(subtitle, logoX + logoSize + 16, logoY + 48);

  const now = new Date();
  const dateStr = now.toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeStr = now.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });

  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.text;
  ctx.font = "800 34px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(timeStr, W - 48, logoY + 30);
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = "500 15px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(dateStr, W - 48, logoY + 52);
  ctx.textAlign = "left";
}

/** Veľký, výstižný titulok pod hlavičkou. */
export function drawTitle(
  ctx: CanvasRenderingContext2D,
  title: string,
  meta: string,
  accent: string,
) {
  const y = 148;
  ctx.textBaseline = "alphabetic";
  ctx.beginPath();
  ctx.roundRect(48, y - 34, 6, 44, 3);
  ctx.fillStyle = accent;
  ctx.fill();

  ctx.fillStyle = PALETTE.text;
  ctx.font = "900 46px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.letterSpacing = "-1px";
  ctx.fillText(title.toUpperCase(), 70, y);
  ctx.letterSpacing = "0px";

  ctx.fillStyle = PALETTE.muted;
  ctx.font = "600 19px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(meta, 70, y + 30);
}

export function drawFooter(ctx: CanvasRenderingContext2D, rightText: string) {
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(48, H - 76, W - 96, 1);
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = "600 17px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("swsko.sk  ·  info@swsko.sk", 48, H - 40);
  ctx.textAlign = "right";
  ctx.fillText(rightText, W - 48, H - 40);
  ctx.textAlign = "left";
}

export function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string = PALETTE.muted,
) {
  ctx.fillStyle = color;
  ctx.font = "700 13px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text.toUpperCase(), x, y);
}

export function drawBigNumber(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  color: string = PALETTE.text,
) {
  ctx.fillStyle = color;
  ctx.font = "900 42px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(value, x, y);
}

export function drawStatCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: string,
  color: string,
) {
  drawGlassPanel(ctx, x, y, w, h, 16);
  const cx = x + 16;
  const cy = y + h / 2;
  ctx.beginPath();
  ctx.arc(cx + 8, cy, 7, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = "900 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(value, cx + 26, cy + 1);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "700 12px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(label.toUpperCase(), cx + 26, cy - 18);
  ctx.textBaseline = "alphabetic";
}

export function drawSectionTitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
) {
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "700 13px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text.toUpperCase(), x, y);
}

/** Kompaktný farebný čip do legendy. */
export function drawChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  color: string,
): number {
  ctx.font = "700 20px system-ui, -apple-system, Segoe UI, sans-serif";
  const textW = ctx.measureText(label).width;
  const w = textW + 54;
  const h = 44;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + 22, y + h / 2, 8, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = PALETTE.text;
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 40, y + h / 2 + 1);
  ctx.textBaseline = "alphabetic";
  return w;
}

export async function drawBaseMap(
  ctx: CanvasRenderingContext2D,
  geo: FeatureCollection,
  box: { x: number; y: number; w: number; h: number },
  paint: (name: string) => string,
  options: { highlight?: string | null; glow?: (name: string) => string | null } = {},
): Promise<Projection> {
  const project = makeProjection(geo, {
    x: box.x + 12,
    y: box.y + 12,
    w: box.w - 24,
    h: box.h - 24,
  });

  const path = (f: Feature) => {
    ctx.beginPath();
    for (const ring of polygonsOf(f)) {
      ring.forEach(([lon, lat], i) => {
        const [px, py] = project(lon as number, lat as number);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
    }
  };

  // 1) tmavý podklad celej krajiny — mapa vystúpi z pozadia
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  for (const f of geo.features) {
    path(f);
    ctx.fillStyle = "#0b1424";
    ctx.fill();
  }
  ctx.restore();

  // 2) aktívne okresy + žiara
  for (const f of geo.features) {
    const name = (f.properties as { name?: string } | null)?.name ?? "";
    const fill = paint(name);
    const active = fill !== PALETTE.bgLight;
    const isSelected = !!options.highlight && normalize(name) === normalize(options.highlight);
    const glow = options.glow?.(name) ?? (active ? fill : null);

    if (glow) {
      ctx.save();
      ctx.shadowColor = glow;
      ctx.shadowBlur = 26;
      path(f);
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.restore();
    } else if (isSelected) {
      path(f);
      ctx.fillStyle = "rgba(148,163,184,0.35)";
      ctx.fill();
    }

    path(f);
    ctx.strokeStyle = active
      ? "rgba(255,255,255,0.55)"
      : isSelected
        ? "rgba(255,255,255,0.7)"
        : "rgba(255,255,255,0.16)";
    ctx.lineWidth = active || isSelected ? 1.4 : 0.7;
    ctx.stroke();
  }

  return project;
}

/** Modernizovaný PNG prehľad hlásení. */
export async function renderReportsImage(reports: Report[]): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  drawAtmosphericBackground(ctx);

  const [logo, geoRes] = await Promise.all([
    loadImage(logoAsset.url),
    fetch("/data/sk-districts.geojson").then((r) => r.json() as Promise<FeatureCollection>),
  ]);

  drawHeader(ctx, logo, "Prehľad aktuálnych hlásení");

  // agregácie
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

  // mapa
  const mapBox = { x: 40, y: 140, w: W - 80, h: 560 };
  const project = await drawBaseMap(
    ctx,
    geoRes,
    mapBox,
    (name) => {
      const list = reportsByOkresKey.get(normalize(name)) ?? [];
      return list.length ? styleForJav(list[0].typ_javu).color : PALETTE.bgLight;
    },
  );

  // značky s presnou polohou
  for (const r of reports) {
    if (r.lat == null || r.lon == null) continue;
    const [px, py] = project(Number(r.lon), Number(r.lat));
    const { color } = styleForJav(r.typ_javu);
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.stroke();
  }

  // prevládajúci jav
  const domY = mapBox.y + mapBox.h + 28;
  drawGlassPanel(ctx, 40, domY, W - 80, 86, 18, { accent: dominant ? styleForJav(dominant[0]).color : undefined });
  drawLabel(ctx, "Prevládajúci jav", 74, domY + 28);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "800 30px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(
    dominant ? `${dominant[0]} — ${dominant[1]} z ${reports.length}` : "Žiadne hlásenia",
    74,
    domY + 64,
  );

  // štatistiky
  const statsY = domY + 86 + 24;
  const totalLabel = `${reports.length} ${
    reports.length === 1
      ? "hlásenie"
      : reports.length >= 2 && reports.length <= 4
        ? "hlásenia"
        : "hlásení"
  }`;
  ctx.fillStyle = PALETTE.text;
  ctx.font = "800 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(`${totalLabel} za posledných 45 minút`, 40, statsY);

  const cardW = 170;
  const cardH = 64;
  const gap = 14;
  let cx = 40;
  let cy = statsY + 20;
  for (const [typ, count] of typeList.slice(0, 6)) {
    if (cx + cardW > W - 40) {
      cx = 40;
      cy += cardH + gap;
    }
    drawStatCard(ctx, cx, cy, cardW, cardH, typ, String(count), styleForJav(typ).color);
    cx += cardW + gap;
  }

  let districtsY = cy + cardH + 28;
  if (typeList.length <= 3) districtsY = statsY + 120;

  // okresy
  drawSectionTitle(ctx, "Okresy s hláseniami", 40, districtsY);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "500 20px system-ui, -apple-system, Segoe UI, sans-serif";
  const okresText = okresList.length
    ? okresList.map(([name, v]) => `${name} (${v.count})`).join(" · ")
    : "Zatiaľ bez priradeného okresu.";
  drawWrapped(ctx, okresText, 40, districtsY + 28, W - 80, 28, 2);

  drawFooter(ctx, "Severe Weather Slovakia");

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
