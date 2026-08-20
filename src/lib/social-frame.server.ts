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
import { svgToPng } from "@/lib/svg-render.server";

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
  <text x="120" y="90" fill="${PALETTE.subtle}" font-family="Inter" font-weight="400" font-size="15">${esc(options.subtitle)}</text>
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
 * Vykreslí brandovanú grafiku. Ak rasterizácia SVG zlyhá (WASM nedostupný),
 * vráti aspoň samotnú mapu, aby príspevok nespadol.
 */
export async function renderSocialFramePng(
  origin: string,
  options: SocialFrameOptions,
): Promise<Uint8Array> {
  try {
    return await svgToPng(await buildSocialFrameSvg(origin, options), W, origin);
  } catch {
    return options.mapPng;
  }
}
