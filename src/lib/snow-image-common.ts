/**
 * Čistá logika pre obrázok snehovej pokrývky (klientsky bezpečný, bez canvas knižníc).
 * Zdieľajú ju Facebook grafika (1200 × 1200) aj Instagram Story (1080 × 1920).
 */
import { SNOW_STOPS } from "@/lib/snow";

export type SnowImagePoint = {
  id: string;
  lat: number;
  lon: number;
  depth: number;
  lokalita: string;
  okres: string | null;
  created_at: string;
  note: string;
};

export type DistrictSnow = { okres: string; max: number; avg: number; n: number };

/** Názov okresu bez diakritiky a navyše medzier — na porovnanie s mapovým súborom. */
export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Agregácia po okresoch: najvyššia a priemerná výška + počet hlásení, od najviac snehu. */
export function districtSnow(points: SnowImagePoint[]): DistrictSnow[] {
  const byOkres = new Map<string, number[]>();
  for (const p of points) {
    const okres = (p.okres ?? "").trim();
    if (!okres) continue;
    byOkres.set(okres, [...(byOkres.get(okres) ?? []), p.depth]);
  }
  return [...byOkres.entries()]
    .map(([okres, depths]) => ({
      okres,
      max: Math.max(...depths),
      avg: Math.round(depths.reduce((a, b) => a + b, 0) / depths.length),
      n: depths.length,
    }))
    .sort((a, b) => b.max - a.max || b.n - a.n || a.okres.localeCompare(b.okres, "sk"));
}

/** Pásma farebnej stupnice odvodené zo SNOW_STOPS: [od cm, farba, popisek]. */
export const SNOW_BANDS: Array<{ from: number; color: string; label: string }> = SNOW_STOPS.map(
  ([from, color], i) => {
    const next = SNOW_STOPS[i + 1]?.[0];
    return { from, color, label: next == null ? `nad ${from} cm` : `${from}–${next} cm` };
  },
);

/** Čitateľná farba textu nad farebným pásikom. */
function readableOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#0b1220" : "#f8fafc";
}

/**
 * Vodorovný pás snehovej stupnice (rovnaké farby ako na mape).
 * Vrátí výšku, ktorú pás zabral.
 */
export function drawSnowScale(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  rows = 1,
): number {
  const perRow = Math.ceil(SNOW_BANDS.length / rows);
  const segW = w / perRow;
  const chipH = 26;
  const rowH = chipH + 10;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  SNOW_BANDS.forEach((band, i) => {
    const sx = x + (i % perRow) * segW;
    const sy = y + Math.floor(i / perRow) * rowH;
    ctx.fillStyle = band.color;
    ctx.beginPath();
    ctx.roundRect(sx + 2, sy, segW - 4, chipH, 6);
    ctx.fill();
    ctx.fillStyle = readableOn(band.color);
    ctx.font = "800 13px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(band.label, sx + segW / 2, sy + chipH / 2 + 1);
  });
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  return rows * rowH;
}

/** Karta miesta v TOP zozname: „lokalita, okres X" + výška snehu. */
export function drawSnowCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  place: string,
  value: string,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = "rgba(11,18,32,0.82)";
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const cx = x + 16;
  const cy = y + h / 2;
  ctx.beginPath();
  ctx.arc(cx + 8, cy, 7, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  ctx.textBaseline = "middle";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 12px system-ui, -apple-system, Segoe UI, sans-serif";
  let label = place.toUpperCase();
  const maxW = w - 60;
  while (label.length > 3 && ctx.measureText(label).width > maxW) label = label.slice(0, -2) + "…";
  ctx.fillText(label, cx + 26, cy - 16);

  ctx.fillStyle = "#f1f5f9";
  ctx.font = "900 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(value, cx + 26, cy + 8);
  ctx.textBaseline = "alphabetic";
}

/** Názov miesta pre karty: „lokalita, okres X" (bez opakovania, ak je to to isté). */
export function snowPlace(point: SnowImagePoint): string {
  const lok = (point.lokalita ?? "").trim();
  const okres = (point.okres ?? "").trim();
  if (!okres) return lok || "neznáme miesto";
  if (!lok || normalizeName(lok) === normalizeName(okres)) return `okres ${okres}`;
  return `${lok}, okres ${okres}`;
}

/** Názov súboru s grafiku snehovej pokrývky. */
export function snowImageFilename(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `sws-sneh-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
}

/**
 * Body pre plochu snehu: k hláseniam pridá „nulové“ body v mriežke nad Slovenskom
 * tam, kde v okolí (~minKm) nikto nič nenahlásil — plocha tak neprefarbí prázdne oblasti.
 */
export function snowHeatPoints(
  points: Array<{ lat: number; lon: number; depth: number }>,
  minKm = 20,
): Array<{ lat: number; lon: number; v: number }> {
  const real = points
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))
    .map((p) => ({ lat: p.lat, lon: p.lon, v: p.depth }));
  const out = [...real];
  for (let lat = 47.7; lat <= 49.65; lat += 0.15) {
    for (let lon = 16.8; lon <= 22.6; lon += 0.2) {
      const near = real.some((p) => {
        const dy = (p.lat - lat) * 111;
        const dx = (p.lon - lon) * 111 * Math.cos((lat * Math.PI) / 180);
        return dx * dx + dy * dy < minKm * minKm;
      });
      if (!near) out.push({ lat, lon, v: 0 });
    }
  }
  return out;
}
