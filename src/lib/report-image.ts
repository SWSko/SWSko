import { periodText, type ReportPeriod } from "@/lib/report-period";
import { finishMap, getZoomView, openMapClip, type ViewBox } from "@/lib/export-view";
import { drawHeatOverlay, getHeatMode } from "@/lib/heat";
import type { CountryCode } from "@/lib/countries";
import type { Feature, FeatureCollection, Position } from "geojson";
import type { Report } from "@/lib/reports.functions";
import { styleForJav } from "@/lib/jav-style";
import { radiusKmForJav } from "@/lib/report-extent";
import logoAsset from "@/assets/logo.png.asset.json";
import cloudBg from "@/assets/cloud-bg.jpg";

const W = 1200;
const H = 1200;
const SCALE = 2;

export const IMG_W = W;
export const IMG_H = H;
export const IMG_SCALE = SCALE;

export type ImageRenderEnvironment = {
  createCanvas: () => HTMLCanvasElement;
  loadImage: (src: string) => Promise<HTMLImageElement | null>;
  fetch: (input: string) => Promise<Response>;
  exportScale?: number;
  skipDataUrl?: boolean;
};

export const PALETTE = {
  bg: "#070b14",
  bgMid: "#0b1220",
  bgLight: "#111c2e",
  land: "#2b3d59",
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

export function loadImage(
  src: string,
  environment?: ImageRenderEnvironment,
): Promise<HTMLImageElement | null> {
  if (environment) return environment.loadImage(src);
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

/** Obdĺžnik výrezu ako FeatureCollection (pre makeProjection). */
export function viewFrame(v: ViewBox): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [v.west, v.south],
              [v.east, v.south],
              [v.east, v.north],
              [v.west, v.north],
              [v.west, v.south],
            ],
          ],
        },
      },
    ],
  };
}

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

export function createCanvas(environment?: ImageRenderEnvironment): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const serverScale = environment?.exportScale;
  const scale = serverScale === 1 ? 1 : SCALE;
  const canvas = environment?.createCanvas() ?? document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");
  ctx.scale(scale, scale);
  return { canvas, ctx };
}

export async function drawAtmosphericBackground(
  ctx: CanvasRenderingContext2D,
  environment?: ImageRenderEnvironment,
) {
  await drawCloudScape(ctx, W, H, environment);
}

let browserCloudPhotoPromise: Promise<HTMLImageElement | null> | null = null;
function loadCloudPhoto(environment?: ImageRenderEnvironment) {
  if (environment) return loadImage(cloudBg, environment);
  browserCloudPhotoPromise ??= loadImage(cloudBg);
  return browserCloudPhotoPromise;
}

/**
 * Silueta oblakov: vrstvy prekrývajúcich sa kupovitých tvarov s mäkkým
 * presvetlením zhora. Kreslí sa deterministicky, aby export vyzeral vždy rovnako.
 */
export async function drawCloudScape(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  environment?: ImageRenderEnvironment,
) {
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, "#0d1626");
  base.addColorStop(0.35, "#0a1120");
  base.addColorStop(1, "#04070d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // reálna fotografia búrkových oblakov ako pozadie (cover fit)
  const photo = await loadCloudPhoto(environment);
  if (photo) {
    const scale = Math.max(w / photo.width, h / photo.height);
    const dw = photo.width * scale;
    const dh = photo.height * scale;
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.drawImage(photo, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.restore();

    // stmavenie + modrý nádych, aby text a mapa zostali čitateľné
    const tint = ctx.createLinearGradient(0, 0, 0, h);
    tint.addColorStop(0, "rgba(7, 15, 30, 0.62)");
    tint.addColorStop(0.5, "rgba(6, 12, 24, 0.72)");
    tint.addColorStop(1, "rgba(4, 7, 13, 0.86)");
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, w, h);
  }

  // vinětácia po okrajoch
  const vign = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.78);
  vign.addColorStop(0, "rgba(0,0,0,0)");
  vign.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vign;
  ctx.fillRect(0, 0, w, h);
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
  timestamp: Date = new Date(),
  timeLabel?: string,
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

  const now = timestamp;
  const dateStr = now.toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Bratislava",
  });
  const timeStr = now.toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

  ctx.textAlign = "right";
  if (timeLabel) {
    ctx.fillStyle = PALETTE.subtle;
    ctx.font = "600 14px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(timeLabel, W - 48, logoY - 4);
  }
  // s popisom nad časom sa čas a dátum posúvajú nižšie, aby sa neprekrývali
  const shift = timeLabel ? 8 : 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = "800 34px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(timeStr, W - 48, logoY + 30 + shift);
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = "500 15px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(dateStr, W - 48, logoY + 52 + shift);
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
  ctx.fillText("swsko.sk  ·  info@swsko.sk", 48, H - 46);
  ctx.font = "500 14px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    "Facebook: Severe Weather Slovakia  ·  Instagram: @severe_weather_slovakia",
    48,
    H - 24,
  );
  ctx.textAlign = "right";
  ctx.font = "600 17px system-ui, -apple-system, Segoe UI, sans-serif";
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
  options: {
    highlight?: string | null;
    glow?: (name: string) => string | null;
    /** Doplnkové farby javov pre jemné pruhovanie okresu (bez dominantnej farby). */
    stripes?: (name: string) => string[] | null;
    /** vlastný výrez obrázka (inak priblížený výrez mapy na stránke, ak je) */
    view?: ViewBox | null;
  } = {},
): Promise<Projection> {
  // priblížená mapa: obrázok ukáže len priblížený výrez (orezanie ukončí finishMap)
  const zoom = options.view !== undefined ? options.view : getZoomView();
  const project = zoom
    ? makeProjection(viewFrame(zoom), box)
    : makeProjection(geo, {
        x: box.x + 12,
        y: box.y + 12,
        w: box.w - 24,
        h: box.h - 24,
      });
  if (zoom) {
    const [fx0, fy0] = project(zoom.west, zoom.north);
    const [fx1, fy1] = project(zoom.east, zoom.south);
    openMapClip(ctx, [fx0, fy0, fx1 - fx0, fy1 - fy0]);
    ctx.fillStyle = "#070d18";
    ctx.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
  }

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

    const extra = options.stripes?.(name);
    if (extra && extra.length) {
      ctx.save();
      path(f);
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 3;
      const diag = box.w + box.h;
      let i = 0;
      for (let d = -diag; d < diag; d += 18) {
        ctx.strokeStyle = extra[i % extra.length];
        i += 1;
        ctx.beginPath();
        ctx.moveTo(box.x + d, box.y);
        ctx.lineTo(box.x + d + box.h, box.y + box.h);
        ctx.stroke();
      }
      ctx.restore();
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

/** Krajinové varianty prehľadu hlásení — grafika je pre všetky rovnaká. */
export const REPORTS_IMAGE_COUNTRY: Record<CountryCode, { geo: string; title: string }> = {
  SK: { geo: "/data/sk-districts.geojson", title: "Prehľad aktuálnych hlásení" },
  CZ: { geo: "/data/cz-districts.geojson", title: "Prehľad aktuálnych hlásení — Česko" },
  AT: { geo: "/data/at-districts.geojson", title: "Prehľad aktuálnych hlásení — Rakúsko" },
  PL: { geo: "/data/pl-districts.geojson", title: "Prehľad aktuálnych hlásení — Poľsko" },
  HU: { geo: "/data/hu-districts.geojson", title: "Prehľad aktuálnych hlásení — Maďarsko" },
};

/** Modernizovaný PNG prehľad hlásení. */
export async function renderReportsImage(
  reports: Report[],
  environment?: ImageRenderEnvironment,
  country: CountryCode = "SK",
  period: ReportPeriod = 0,
): Promise<ReportImageResult> {
  const conf = REPORTS_IMAGE_COUNTRY[country];
  const title = period ? conf.title.replace("aktuálnych ", "") : conf.title;
  const { canvas, ctx } = createCanvas(environment);
  await drawAtmosphericBackground(ctx, environment);

  const [logo, geoRes] = await Promise.all([
    loadImage(logoAsset.url, environment),
    (environment?.fetch(conf.geo) ?? fetch(conf.geo)).then(
      (r) => r.json() as Promise<FeatureCollection>,
    ),
  ]);

  drawHeader(ctx, logo, title);

  // agregácie
  const byType = new Map<string, number>();
  for (const r of reports) {
    byType.set(r.typ_javu, (byType.get(r.typ_javu) ?? 0) + 1);
  }
  const typeList = [...byType.entries()].sort((a, b) => b[1] - a[1]);
  const dominant = typeList[0];

  // rozpis pripravíme vopred — podľa počtu riadkov prispôsobíme výšku mapy
  const stripOkres = (s: string) => normalize(s).replace(/^okres\s+/, "");
  const typeOrder = new Map(typeList.map(([typ], i) => [typ, i] as const));
  type Entry = { label: string; color: string; typ: string };

  const buildEntries = (list: Report[], withPlace: boolean): Entry[] => {
    const seen = new Set<string>();
    const out: Entry[] = [];
    for (const r of list) {
      if (!r.okres) continue;
      const lok = (r.lokalita ?? "").trim();
      // pri vetre uvádzame konkrétnu stanicu, nie okres
      const isWind = /vietor/i.test(r.typ_javu);
      const label =
        isWind && lok
          ? lok
          : withPlace && lok && stripOkres(lok) !== stripOkres(r.okres)
            ? `${lok} (${r.okres})`
            : r.okres;
      const key = `${r.typ_javu}|${normalize(label)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ label, color: styleForJav(r.typ_javu).color, typ: r.typ_javu });
    }
    return out.sort(
      (a, b) =>
        (typeOrder.get(a.typ) ?? 99) - (typeOrder.get(b.typ) ?? 99) ||
        a.label.localeCompare(b.label, "sk"),
    );
  };

  const autoEntries = buildEntries(
    reports.filter((r) => r.is_auto),
    false,
  );
  const userEntries = buildEntries(
    reports.filter((r) => !r.is_auto),
    true,
  );

  const COLS = 3;
  const ROW_H = 22;
  const rowsAuto = Math.ceil(autoEntries.length / COLS);
  const rowsUser = Math.ceil(userEntries.length / COLS);
  // potrebná výška panelu: názov rozpisu + nadpisy skupín + riadky + rezervy
  const neededListH =
    28 +
    (autoEntries.length ? 24 + rowsAuto * ROW_H + 10 : 0) +
    (userEntries.length ? 24 + rowsUser * ROW_H + 10 : 0) +
    38;

  const totalLabel = `${reports.length} ${
    reports.length === 1
      ? "hlásenie"
      : reports.length >= 2 && reports.length <= 4
        ? "hlásenia"
        : "hlásení"
  }`;
  drawTitle(
    ctx,
    title,
    `${totalLabel} ${periodText(period)}`,
    dominant ? styleForJav(dominant[0]).color : PALETTE.accent,
  );

  // legenda javov nad mapou
  const legendY = 196;
  let lx = 48;
  for (const [typ, count] of typeList.slice(0, 5)) {
    const label = `${typ} ${count}`;
    ctx.font = "700 20px system-ui, -apple-system, Segoe UI, sans-serif";
    const need = ctx.measureText(label).width + 54;
    if (lx + need > W - 48) break;
    lx += drawChip(ctx, lx, legendY, label, styleForJav(typ).color) + 12;
  }

  // mapa – veľká, cez celú šírku
  const MAP_H_MAX = 560;
  const MAP_H_MIN = 360;
  const mapY = legendY + 56;
  const availableForList = H - 96 - (mapY + MAP_H_MAX + 14);
  const shrink = Math.max(0, neededListH - availableForList);
  const mapH = Math.max(MAP_H_MIN, MAP_H_MAX - shrink);
  const mapBox = { x: 48, y: mapY, w: W - 96, h: mapH };
  const project = await drawBaseMap(
    ctx,
    geoRes,
    mapBox,
    // okresy sú len podklad — jav sa kreslí presnou plochou navrch
    () => PALETTE.land,
  );
  const heatOn = getHeatMode("reports");
  if (heatOn)
    drawHeatOverlay(
      ctx,
      geoRes,
      project,
      reports
        .filter((r) => r.lat != null && r.lon != null)
        .map((r) => ({ lat: Number(r.lat), lon: Number(r.lon), v: 1 })),
      "reports",
      "density",
    );

  // plochy dosahu javov okolo miesta hlásenia
  for (const r of heatOn ? [] : reports) {
    if (r.lat == null || r.lon == null) continue;
    const lat = Number(r.lat);
    const lon = Number(r.lon);
    const [px, py] = project(lon, lat);
    const [, py10] = project(lon, lat + 0.09); // ~10 km na sever
    const pxPerKm = Math.abs(py10 - py) / 10;
    const { color } = styleForJav(r.typ_javu);
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, Math.max(5, radiusKmForJav(r.typ_javu) * pxPerKm), 0, Math.PI * 2);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }

  // značky s presnou polohou
  for (const r of reports) {
    if (r.lat == null || r.lon == null) continue;
    const [px, py] = project(Number(r.lon), Number(r.lat));
    const { color } = styleForJav(r.typ_javu);
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.stroke();
  }

  // rozpis hlásení – kompaktný pás pod mapou
  const listX = 48;
  finishMap(ctx);
  const listY = mapBox.y + mapBox.h + 14;
  const listW = W - 96;
  const listH = H - 96 - listY;
  drawGlassPanel(ctx, listX, listY, listW, listH, 16);

  const districtsY = listY + 24;
  drawSectionTitle(ctx, "Rozpis hlásení", listX + 24, districtsY);
  let cy = districtsY + 28;
  const limit = listY + listH - 14;

  if (!typeList.length) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = "500 21px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("Zatiaľ žiadne hlásenia.", listX + 24, cy);
  }

  const ellipsize = (text: string, max: number) => {
    if (ctx.measureText(text).width <= max) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
    return `${t}…`;
  };

  const drawTypeBadge = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    color: string,
  ): number => {
    ctx.font = "700 10px system-ui, -apple-system, Segoe UI, sans-serif";
    const textW = ctx.measureText(text).width;
    const padX = 6;
    const h = 14;
    const w = Math.round(textW + padX * 2);
    const bx = x;
    const by = y - h / 2;
    roundRect(ctx, bx, by, w, h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + padX, y + 1);
    ctx.textBaseline = "alphabetic";
    return w;
  };

  // Vždy tri stĺpce — priestor sa rieši zmenšením mapy.
  const totalAvailable = Math.max(0, limit - cy - 48 - 12);
  const COL_W = (listW - 56) / COLS;

  const drawGroup = (
    title: string,
    entries: Entry[],
    startY: number,
    rowH: number,
    fontSize: number,
  ): number => {
    if (!entries.length || rowH < 1) return startY;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = "700 14px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.letterSpacing = "1.5px";
    ctx.fillText(title.toUpperCase(), listX + 24, startY);
    ctx.letterSpacing = "0px";
    const rowsY = startY + 24;

    const rows = Math.ceil(entries.length / COLS);
    const labelFont = `500 ${fontSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
    const badgeFont = "700 10px system-ui, -apple-system, Segoe UI, sans-serif";

    entries.forEach((item, i) => {
      const col = Math.floor(i / rows);
      const row = i % rows;
      const x = listX + 24 + col * COL_W;
      const y = rowsY + row * rowH;

      ctx.font = badgeFont;
      const badgeW = drawTypeBadge(ctx, x, y, item.typ, item.color);

      ctx.font = labelFont;
      ctx.textBaseline = "middle";
      ctx.fillStyle = PALETTE.text;
      const maxLabelW = Math.max(20, COL_W - badgeW - 24);
      const label = ellipsize(item.label, maxLabelW);
      ctx.fillText(label, x + badgeW + 10, y + 1);
      ctx.textBaseline = "alphabetic";
    });
    return rowsY + rows * rowH + 10;
  };

  // Vypíšeme všetky hlásenia — výšku riadku prispôsobíme počtu záznamov.
  const totalRows = rowsAuto + rowsUser;
  const rowH =
    totalRows > 0 ? Math.max(16, Math.min(ROW_H, Math.floor(totalAvailable / totalRows))) : ROW_H;
  const FONT_SIZE = Math.max(12, Math.min(17, rowH - 5));

  let gy = cy;
  gy = drawGroup("Automatické hlásenia (Okresy)", autoEntries, gy, rowH, FONT_SIZE);
  drawGroup("Hlásenia používateľov", userEntries, gy, rowH, FONT_SIZE);

  drawFooter(ctx, "Severe Weather Slovakia");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  const skipDataUrl = environment?.skipDataUrl;
  return { dataUrl: skipDataUrl ? "" : canvas.toDataURL("image/png"), blob };
}

export function reportsImageFilename(country: CountryCode = "SK"): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const prefix = country === "SK" ? "sws-hlasenia" : `sws-${country.toLowerCase()}-hlasenia`;
  return `${prefix}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}
