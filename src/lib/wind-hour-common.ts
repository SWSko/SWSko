import type { FeatureCollection, Position } from "geojson";
import { polygonsOf } from "@/lib/report-image";
import { isMountainStation } from "@/lib/shmu-stations";

/** Beaufortova stupnica (km/h) — horná hranica (bez nej), farba, stupeň. */
export const BEAUFORT: Array<[number, string, string]> = [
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
/** Od 7 Bft (50 km/h) označujeme silný vietor. */
export const STRONG_WIND_KMH = 50;
export const WARN_COLOR = "#ef4444";

export function beaufortColor(kmh: number): string {
  return BEAUFORT.find(([max]) => kmh < max)![1];
}

export { isMountainStation };

function inRing(lon: number, lat: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as [number, number];
    const [xj, yj] = ring[j] as [number, number];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Názov okresu, v ktorom stanica leží. */
export function districtOf(
  geo: FeatureCollection,
  lon: number | null,
  lat: number | null,
): string | null {
  if (lon == null || lat == null) return null;
  for (const f of geo.features) {
    for (const poly of polygonsOf(f)) {
      if (inRing(lon, lat, poly)) return String(f.properties?.name ?? "") || null;
    }
  }
  return null;
}

/** „Mesto, okres X" — pri Bratislave/Košiciach stačí názov mestskej časti. */
export function stationPlace(
  geo: FeatureCollection,
  name: string,
  lon: number | null,
  lat: number | null,
): string {
  const d = districtOf(geo, lon, lat);
  return d ? `${name}, okres ${d}` : name;
}

/** Vodorovný pás Beaufortovej stupnice. */
export function drawBeaufortBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  rows = 1,
) {
  const perRow = Math.ceil(BEAUFORT.length / rows);
  const segW = w / perRow;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let lo = 0;
  for (const [i, [max, color, bft]] of BEAUFORT.entries()) {
    const sx = x + (i % perRow) * segW;
    const sy = y + Math.floor(i / perRow) * 62;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(sx + 2, sy, segW - 4, 26, 6);
    ctx.fill();
    ctx.fillStyle = "#0b1220";
    ctx.font = "800 14px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(`${bft} Bft`, sx + segW / 2, sy + 14);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 13px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(
      max === Infinity ? `≥ ${lo} km/h` : `${lo}–${max - 1} km/h`,
      sx + segW / 2,
      sy + 42,
    );
    lo = max;
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/** Červený štítok „SILNÝ VIETOR". Vracia šírku. */
export function drawWarnPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text = "⚠ SILNÝ VIETOR",
  size = 16,
): number {
  ctx.font = `900 ${size}px system-ui, -apple-system, Segoe UI, sans-serif`;
  const w = ctx.measureText(text).width + size * 1.4;
  const h = size * 1.9;
  ctx.fillStyle = WARN_COLOR;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + size * 0.7, y + h / 2 + 1);
  ctx.textBaseline = "alphabetic";
  return w;
}

/** Karta stanice v TOP zozname; pri silnom vetre červený rámik a štítok. */
export function drawTopCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  place: string,
  value: string,
  kmh: number,
) {
  const strong = kmh >= STRONG_WIND_KMH;
  ctx.save();
  ctx.fillStyle = "rgba(11,18,32,0.82)";
  ctx.strokeStyle = strong ? WARN_COLOR : "rgba(255,255,255,0.10)";
  ctx.lineWidth = strong ? 2.5 : 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const cx = x + 16;
  const cy = y + h / 2;
  ctx.beginPath();
  ctx.arc(cx + 8, cy, 7, 0, Math.PI * 2);
  ctx.fillStyle = beaufortColor(kmh);
  ctx.fill();
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 12px system-ui, -apple-system, Segoe UI, sans-serif";
  let label = place.toUpperCase();
  const maxW = w - 50 - (strong ? 120 : 0);
  while (label.length > 3 && ctx.measureText(label).width > maxW) label = label.slice(0, -2) + "…";
  ctx.fillText(label, cx + 26, cy - 16);
  ctx.fillStyle = "#f1f5f9";
  // dlhší údaj (čas aj s dátumom) sa zmenší, aby nezasahoval pod štítok
  let size = 24;
  do ctx.font = `900 ${size}px system-ui, -apple-system, Segoe UI, sans-serif`;
  while (ctx.measureText(value).width > maxW && --size > 16);
  ctx.fillText(value, cx + 26, cy + 8);
  ctx.textBaseline = "alphabetic";
  if (strong) {
    ctx.font = "900 11px system-ui, -apple-system, Segoe UI, sans-serif";
    const t = "SILNÝ VIETOR";
    const pw = ctx.measureText(t).width + 16;
    drawWarnPill(ctx, x + w - pw - 12, y + 10, t, 11);
  }
}
