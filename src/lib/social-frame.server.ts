/**
 * Brandovaný rámček pre serverové grafiky (Facebook) — vyzerá rovnako
 * ako obrázky, ktoré si admin sťahuje z webu: hlavička s logom, mapa,
 * vysvetlivky a pätička.
 */
import logoAsset from "@/assets/logo.png.asset.json";
import { svgToPng } from "@/lib/svg-render.server";

const W = 1200;
const H = 1200;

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

/** Vysvetlivky vykreslené ako čipy pod mapou (max 2 riadky). */
function legendChips(items: LegendItem[], x: number, y: number, maxWidth: number): string {
  const out: string[] = [];
  let cx = x;
  let cy = y;
  for (const item of items) {
    const w = Math.round(item.label.length * 9.2) + 46;
    if (cx + w > x + maxWidth) {
      cx = x;
      cy += 44;
    }
    out.push(
      `<g><rect x="${cx}" y="${cy}" width="${w}" height="34" rx="17" fill="rgba(15,23,42,0.62)" stroke="rgba(255,255,255,0.09)"/>` +
        `<circle cx="${cx + 20}" cy="${cy + 17}" r="7" fill="${item.color}"/>` +
        `<text x="${cx + 34}" y="${cy + 23}" fill="#e2e8f0" font-family="Inter" font-weight="700" font-size="16">${esc(
          item.label,
        )}</text></g>`,
    );
    cx += w + 10;
  }
  return out.join("");
}

export type SocialFrameOptions = {
  /** hlavný nadpis, napr. „Radar zrážok“ */
  title: string;
  /** riadok pod nadpisom (čas, počet okresov…) */
  subtitle: string;
  /** PNG mapy (1200×800), vloží sa do rámu */
  mapPng: Uint8Array;
  /** farebné vysvetlivky pod mapou */
  legend?: LegendItem[];
  /** text vľavo dole */
  source?: string;
  /** akcentová farba nadpisu/podnadpisu */
  accent?: string;
};

export async function buildSocialFrameSvg(
  origin: string,
  options: SocialFrameOptions,
): Promise<string> {
  const base = origin.replace(/\/$/, "");
  const logo = await fetchDataUrl(`${base}${logoAsset.url}`);
  const accent = options.accent ?? "#38bdf8";
  const mapX = 48;
  const mapY = 214;
  const mapW = W - 96;
  const mapH = Math.round((mapW * 800) / 1200);
  const mapUrl = `data:image/png;base64,${toBase64(options.mapPng)}`;
  const legendY = mapY + mapH + 34;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="#111c2e"/>
      <stop offset="55%" stop-color="#0b1220"/>
      <stop offset="100%" stop-color="#070b14"/>
    </linearGradient>
    <clipPath id="mapClip"><rect x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" rx="22"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${logo ? `<image href="${logo}" x="48" y="46" width="72" height="72" preserveAspectRatio="xMidYMid meet"/>` : ""}
  <text x="${logo ? 136 : 48}" y="82" fill="#f8fafc" font-family="Inter" font-weight="700" font-size="26">Severe Weather Slovakia</text>
  <text x="${logo ? 136 : 48}" y="108" fill="#94a3b8" font-family="Inter" font-weight="400" font-size="17">swsko.sk</text>
  <text x="48" y="168" fill="#f8fafc" font-family="Inter" font-weight="900" font-size="42">${esc(options.title)}</text>
  <text x="48" y="196" fill="${accent}" font-family="Inter" font-weight="700" font-size="17">${esc(options.subtitle)}</text>
  <rect x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" rx="22" fill="rgba(15,23,42,0.6)" stroke="rgba(255,255,255,0.09)"/>
  <image href="${mapUrl}" x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" clip-path="url(#mapClip)" preserveAspectRatio="xMidYMid slice"/>
  <rect x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" rx="22" fill="none" stroke="rgba(255,255,255,0.12)"/>
  ${options.legend?.length ? legendChips(options.legend, 48, legendY, W - 96) : ""}
  <text x="48" y="${H - 40}" fill="#94a3b8" font-family="Inter" font-weight="400" font-size="16">${esc(
    options.source ?? "Dáta: SHMÚ, Blitzortung, hlásenia používateľov",
  )}</text>
  <text x="${W - 48}" y="${H - 40}" text-anchor="end" fill="#94a3b8" font-family="Inter" font-weight="700" font-size="16">swsko.sk</text>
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
