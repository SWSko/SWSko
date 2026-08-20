/**
 * Serverová kópia grafiky, ktorú si admin sťahuje z webu („Stiahnuť obrázok“).
 *
 * Rozloženie, farby aj typografia sú prevzané 1:1 z `src/lib/report-image.ts`
 * (canvas verzia v prehliadači) — fotka búrkových oblakov ako pozadie,
 * hlavička s logom a časom, titulok s akcentovým prúžkom, čipy s vysvetlivkami,
 * sklenený panel s mapou a pätička s kontaktmi.
 */
import logoAsset from "@/assets/logo.png.asset.json";
import cloudBg from "@/assets/cloud-bg.jpg";
import {
  Raster,
  color,
  decodeImage,
  drawText,
  fetchImage,
  loadFont,
  measureText,
} from "@/lib/raster.server";

const W = 1200;
const H = 1200;

/** Rovnaká paleta ako v report-image.ts */
const PALETTE = {
  text: "#f8fafc",
  muted: "#94a3b8",
  subtle: "rgba(148, 163, 184, 0.6)",
  panel: "rgba(15, 23, 42, 0.52)",
  panelBorder: "rgba(255, 255, 255, 0.09)",
  accent: "#5dade2",
} as const;

export type LegendItem = { color: string; label: string };

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

async function fetchDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/png";
    return `data:${type};base64,${toBase64(new Uint8Array(await res.arrayBuffer()))}`;
  } catch {
    return null;
  }
}

/** Odhad šírky textu (Inter) — canvas measureText na serveri nie je. */
function textWidth(text: string, size: number, bold = false): number {
  return text.length * size * (bold ? 0.58 : 0.53);
}

/** Čipy s vysvetlivkami — rovnaké ako `drawChip` (v 44, r 22, bodka r 8). */
function chips(items: LegendItem[], x: number, y: number, maxRight: number): string {
  const out: string[] = [];
  let cx = x;
  let cy = y;
  for (const item of items) {
    const w = Math.round(textWidth(item.label, 20, true)) + 54;
    if (cx + w > maxRight) {
      if (cx === x) break;
      cx = x;
      cy += 54;
      if (cy > y + 54) break;
    }
    out.push(
      `<g><rect x="${cx}" y="${cy}" width="${w}" height="44" rx="22" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" stroke-width="1"/>` +
        `<circle cx="${cx + 22}" cy="${cy + 22}" r="8" fill="${item.color}" filter="url(#chipGlow)"/>` +
        `<text x="${cx + 40}" y="${cy + 29}" fill="${PALETTE.text}" font-family="Inter" font-weight="700" font-size="20">${esc(
          item.label,
        )}</text></g>`,
    );
    cx += w + 12;
  }
  return out.join("");
}

export type SocialFrameOptions = {
  /** hlavný nadpis (vypíše sa veľkými písmenami) */
  title: string;
  /** riadok pod nadpisom (čas, počet okresov…) */
  subtitle: string;
  /** PNG mapy (1200×800), vloží sa do skleneného panelu */
  mapPng: Uint8Array;
  /** farebné vysvetlivky nad mapou */
  legend?: LegendItem[];
  /** text vpravo dole */
  source?: string;
  /** akcentová farba prúžku pri titulku */
  accent?: string;
};

export async function buildSocialFrameSvg(
  origin: string,
  options: SocialFrameOptions,
): Promise<string> {
  const base = origin.replace(/\/$/, "");
  const [logo, cloud] = await Promise.all([
    fetchDataUrl(`${base}${logoAsset.url}`),
    fetchDataUrl(cloudBg.startsWith("http") ? cloudBg : `${base}${cloudBg}`),
  ]);
  const accent = options.accent ?? PALETTE.accent;

  const now = new Date();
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

  // mapa: rovnaký rám ako v canvas verzii (x 48, šírka W-96), pomer 3:2
  const mapX = 48;
  const mapY = 252;
  const mapW = W - 96;
  const mapH = Math.round((mapW * 2) / 3);
  const mapUrl = `data:image/png;base64,${toBase64(options.mapPng)}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="base" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0d1626"/>
      <stop offset="35%" stop-color="#0a1120"/>
      <stop offset="100%" stop-color="#04070d"/>
    </linearGradient>
    <linearGradient id="tint" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="rgba(7,15,30,0.62)"/>
      <stop offset="50%" stop-color="rgba(6,12,24,0.72)"/>
      <stop offset="100%" stop-color="rgba(4,7,13,0.86)"/>
    </linearGradient>
    <radialGradient id="vign" cx="0.5" cy="0.5" r="0.78">
      <stop offset="35%" stop-color="rgba(0,0,0,0)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.55)"/>
    </radialGradient>
    <linearGradient id="panelHi" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="rgba(255,255,255,0.04)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
    </linearGradient>
    <filter id="chipGlow" x="-150%" y="-150%" width="400%" height="400%">
      <feGaussianBlur stdDeviation="4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="panelShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="rgba(0,0,0,0.6)"/>
    </filter>
    <clipPath id="logoClip"><rect x="48" y="42" width="56" height="56" rx="12"/></clipPath>
    <clipPath id="mapClip"><rect x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" rx="16"/></clipPath>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#base)"/>
  ${cloud ? `<image href="${cloud}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" opacity="0.95"/>` : ""}
  <rect width="${W}" height="${H}" fill="url(#tint)"/>
  <rect width="${W}" height="${H}" fill="url(#vign)"/>

  ${logo ? `<image href="${logo}" x="48" y="42" width="56" height="56" clip-path="url(#logoClip)" preserveAspectRatio="xMidYMid slice"/>` : ""}
  <text x="120" y="68" fill="${PALETTE.text}" font-family="Inter" font-weight="700" font-size="20" letter-spacing="2">SEVERE WEATHER SLOVAKIA</text>
  <text x="120" y="90" fill="${PALETTE.subtle}" font-family="Inter" font-weight="400" font-size="15">${esc(options.title)}</text>
  <text x="${W - 48}" y="72" text-anchor="end" fill="${PALETTE.text}" font-family="Inter" font-weight="900" font-size="34">${esc(timeStr)}</text>
  <text x="${W - 48}" y="94" text-anchor="end" fill="${PALETTE.subtle}" font-family="Inter" font-weight="400" font-size="15">${esc(dateStr)}</text>

  <rect x="48" y="114" width="6" height="44" rx="3" fill="${accent}"/>
  <text x="70" y="148" fill="${PALETTE.text}" font-family="Inter" font-weight="900" font-size="46" letter-spacing="-1">${esc(
    options.title.toUpperCase(),
  )}</text>
  <text x="70" y="178" fill="${PALETTE.muted}" font-family="Inter" font-weight="700" font-size="19">${esc(options.subtitle)}</text>

  ${options.legend?.length ? chips(options.legend, 48, 196, W - 48) : ""}

  <g filter="url(#panelShadow)">
    <rect x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" rx="16" fill="${PALETTE.panel}"/>
  </g>
  <image href="${mapUrl}" x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" clip-path="url(#mapClip)" preserveAspectRatio="xMidYMid slice"/>
  <rect x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" rx="16" fill="url(#panelHi)"/>
  <rect x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" rx="16" fill="none" stroke="${PALETTE.panelBorder}" stroke-width="1"/>

  <rect x="48" y="${H - 76}" width="${W - 96}" height="1" fill="rgba(255,255,255,0.06)"/>
  <text x="48" y="${H - 46}" fill="${PALETTE.subtle}" font-family="Inter" font-weight="700" font-size="17">swsko.sk  ·  info@swsko.sk</text>
  <text x="48" y="${H - 24}" fill="${PALETTE.subtle}" font-family="Inter" font-weight="400" font-size="14">Facebook: Severe Weather Slovakia  ·  Instagram: @severe_weather_slovakia</text>
  <text x="${W - 48}" y="${H - 40}" text-anchor="end" fill="${PALETTE.subtle}" font-family="Inter" font-weight="700" font-size="17">${esc(
    options.source ?? "Severe Weather Slovakia",
  )}</text>
</svg>`;
}

/**
 * Vykreslí brandovanú grafiku úplne v JS (bez WASM rasterizácie SVG), aby to
 * spoľahlivo fungovalo aj v edge runtime. Layout kopíruje SVG verziu vyššie.
 * Ak by čokoľvek zlyhalo, vráti aspoň samotnú mapu, nech príspevok nespadne.
 */
export async function renderSocialFramePng(
  origin: string,
  options: SocialFrameOptions,
): Promise<Uint8Array> {
  try {
    return await drawSocialFrame(origin, options);
  } catch {
    return options.mapPng;
  }
}

async function drawSocialFrame(
  origin: string,
  options: SocialFrameOptions,
): Promise<Uint8Array> {
  const base = origin.replace(/\/$/, "");
  const accent = color(options.accent ?? PALETTE.accent);
  const text = color(PALETTE.text);
  const muted = color(PALETTE.muted);
  const subtle = color(PALETTE.subtle);

  const [logo, cloud, map, f400, f700, f900] = await Promise.all([
    fetchImage(`${base}${logoAsset.url}`),
    fetchImage(cloudBg.startsWith("http") ? cloudBg : `${base}${cloudBg}`),
    Promise.resolve(decodeImage(options.mapPng)),
    loadFont(400),
    loadFont(700),
    loadFont(900),
  ]);

  const r = new Raster(W, H);

  // pozadie: základný prechod + fotka oblakov + tmavý nádych + vineta
  r.linearGradientY(0, 0, W, H, [
    { at: 0, color: color("#0d1626") },
    { at: 0.35, color: color("#0a1120") },
    { at: 1, color: color("#04070d") },
  ]);
  if (cloud) r.drawImage(cloud, 0, 0, W, H, { opacity: 0.95 });
  r.linearGradientY(0, 0, W, H, [
    { at: 0, color: color("rgba(7,15,30,0.62)") },
    { at: 0.5, color: color("rgba(6,12,24,0.72)") },
    { at: 1, color: color("rgba(4,7,13,0.86)") },
  ]);
  r.vignette(0.35, 1, 0.55);

  const now = new Date();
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

  // hlavička
  if (logo) r.drawImage(logo, 48, 42, 56, 56, { radius: 12 });
  drawText(r, f700, "SEVERE WEATHER SLOVAKIA", 120, 68, {
    size: 20,
    color: text,
    letterSpacing: 2,
  });
  drawText(r, f400, options.title, 120, 90, { size: 15, color: subtle });
  drawText(r, f900, timeStr, W - 48, 72, { size: 34, color: text, align: "right" });
  drawText(r, f400, dateStr, W - 48, 94, { size: 15, color: subtle, align: "right" });

  // titulok
  r.fillRect(48, 114, 6, 44, accent, 3);
  drawText(r, f900, options.title.toUpperCase(), 70, 148, {
    size: 46,
    color: text,
    letterSpacing: -1,
  });
  drawText(r, f700, options.subtitle, 70, 178, { size: 19, color: muted });

  // čipy s vysvetlivkami
  if (options.legend?.length) {
    let cx = 48;
    let cy = 196;
    for (const item of options.legend) {
      const label = item.label;
      const w = Math.round(measureText(f700, label, { size: 20, color: text })) + 54;
      if (cx + w > W - 48) {
        if (cx === 48) break;
        cx = 48;
        cy += 54;
        if (cy > 196 + 54) break;
      }
      r.fillRect(cx, cy, w, 44, color("rgba(255,255,255,0.06)"), 22);
      r.strokeRect(cx, cy, w, 44, color("rgba(255,255,255,0.1)"), 22, 1);
      r.fillCircle(cx + 22, cy + 22, 10, color(item.color, 0.3));
      r.fillCircle(cx + 22, cy + 22, 8, color(item.color));
      drawText(r, f700, label, cx + 40, cy + 29, { size: 20, color: text });
      cx += w + 12;
    }
  }

  // sklenený panel s mapou
  const mapX = 48;
  const mapY = 252;
  const mapW = W - 96;
  const mapH = Math.round((mapW * 2) / 3);
  r.fillRect(mapX, mapY, mapW, mapH, color(PALETTE.panel), 16);
  if (map) r.drawImage(map, mapX, mapY, mapW, mapH, { radius: 16 });
  r.strokeRect(mapX, mapY, mapW, mapH, color(PALETTE.panelBorder), 16, 1);

  // pätička
  r.fillRect(48, H - 76, W - 96, 1, color("rgba(255,255,255,0.06)"));
  drawText(r, f700, "swsko.sk  ·  info@swsko.sk", 48, H - 46, { size: 17, color: subtle });
  drawText(
    r,
    f400,
    "Facebook: Severe Weather Slovakia  ·  Instagram: @severe_weather_slovakia",
    48,
    H - 24,
    { size: 14, color: subtle },
  );
  drawText(r, f700, options.source ?? "Severe Weather Slovakia", W - 48, H - 40, {
    size: 17,
    color: subtle,
    align: "right",
  });

  return r.toPng();
}
