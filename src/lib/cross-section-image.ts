import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawFooter,
  drawHeader,
  drawTitle,
  loadImage,
  PALETTE,
  type ReportImageResult,
} from "@/lib/report-image";
import { drawDbzScale } from "@/lib/dbz-scale";

const W = 1200;
const H = 1200;
const ACCENT = "#38bdf8";

const DBZ_STOPS: { dbz: number; rgb: [number, number, number] }[] = [
  { dbz: 15, rgb: [56, 132, 255] },
  { dbz: 25, rgb: [56, 189, 248] },
  { dbz: 35, rgb: [34, 197, 94] },
  { dbz: 42, rgb: [250, 204, 21] },
  { dbz: 48, rgb: [249, 115, 22] },
  { dbz: 55, rgb: [244, 63, 94] },
  { dbz: 62, rgb: [217, 70, 239] },
];

/** Farba odrazivosti – zhodná s radarovou stupnicou webu. */
export function xsColor(dbz: number): string {
  const s = DBZ_STOPS;
  if (dbz <= s[0].dbz) return `rgb(${s[0].rgb.join(",")})`;
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1];
    const b = s[i];
    if (dbz <= b.dbz) {
      const t = (dbz - a.dbz) / (b.dbz - a.dbz);
      const c = a.rgb.map((v, k) => Math.round(v + (b.rgb[k] - v) * t));
      return `rgb(${c.join(",")})`;
    }
  }
  return `rgb(${s[s.length - 1].rgb.join(",")})`;
}

export type CrossSectionRender = {
  grid: (number | null)[];
  rows: number;
  cols: number;
  topKm: number;
  lengthKm: number;
  etop: (number | null)[];
  time: string | null;
  countryLabel: string;
  fromLabel: string;
  toLabel: string;
};

/** Nakreslí samotný panel rezu do zadaného obdĺžnika (používa aj živý náhľad). */
export function drawCrossSection(
  ctx: CanvasRenderingContext2D,
  data: CrossSectionRender,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.save();
  ctx.fillStyle = "rgba(6, 12, 24, 0.85)";
  ctx.fillRect(x, y, w, h);

  const cw = w / data.cols;
  const ch = h / data.rows;
  for (let r = 0; r < data.rows; r++) {
    for (let c = 0; c < data.cols; c++) {
      const v = data.grid[r * data.cols + c];
      if (v == null) continue;
      ctx.fillStyle = xsColor(v);
      ctx.globalAlpha = Math.min(1, 0.55 + (v - 5) / 45);
      // riadok 0 je pri zemi → kreslíme odspodu
      ctx.fillRect(x + c * cw, y + h - (r + 1) * ch, Math.ceil(cw) + 0.5, Math.ceil(ch) + 0.5);
    }
  }
  ctx.globalAlpha = 1;

  // krivka výšky vrcholu ozveny
  ctx.beginPath();
  let started = false;
  for (let c = 0; c < data.cols; c++) {
    const e = data.etop[c];
    if (e == null || e <= 0) {
      started = false;
      continue;
    }
    const px = x + (c + 0.5) * cw;
    const py = y + h - (Math.min(e, data.topKm) / data.topKm) * h;
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // mriežka výšok (0 až 16 km)
  ctx.font = "600 13px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "middle";
  for (let km = 0; km <= data.topKm; km += 2) {
    const py = y + h - (km / data.topKm) * h;
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + w, py);
    ctx.stroke();
    ctx.fillStyle = PALETTE.subtle;
    ctx.textAlign = "right";
    ctx.fillText(`${km} km`, x - 8, py);
  }

  // vzdialenosť
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let i = 0; i <= 4; i++) {
    const px = x + (w * i) / 4;
    ctx.fillStyle = PALETTE.subtle;
    ctx.fillText(`${Math.round((data.lengthKm * i) / 4)} km`, px, y + h + 8);
  }
  ctx.textAlign = "left";
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

export function crossSectionFilename(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `sws-vertikalny-rez-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`;
}

/** Brandovaný export rezu (1200 × 1200). */
export async function renderCrossSectionImage(
  data: CrossSectionRender,
  stats: { maxDbz: number | null; maxEtopKm: number | null },
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);
  const logo = await loadImage(logoAsset.url).catch(() => null);
  drawHeader(ctx, logo, "Vertikálny profil zrážok");

  const timeLabel = data.time
    ? new Date(data.time).toLocaleTimeString("sk-SK", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bratislava",
      })
    : "—";
  drawTitle(
    ctx,
    "Vertikálny rez",
    `${data.countryLabel} · snímka ${timeLabel} · ${Math.round(data.lengthKm)} km`,
    ACCENT,
  );

  const x = 110;
  const y = 250;
  const w = W - x - 60;
  const h = 560;
  drawCrossSection(ctx, data, x, y, w, h);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = "600 16px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`${data.fromLabel}  →  ${data.toLabel}`, x, y + h + 46);

  const parts: string[] = [];
  if (stats.maxDbz != null) parts.push(`Najsilnejšie echo ${Math.round(stats.maxDbz)} dBZ`);
  if (stats.maxEtopKm != null)
    parts.push(`Vrchol ozveny až ${stats.maxEtopKm.toFixed(1)} km`);
  ctx.fillStyle = PALETTE.text;
  ctx.font = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(parts.join("  ·  ") || "Bez zrážkovej ozveny", x, y + h + 84);

  drawDbzScale(ctx, x, y + h + 110, w);

  ctx.fillStyle = PALETTE.subtle;
  ctx.font = "500 14px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    "Približný profil zo zložených kompozitov (max. odrazivosť, CAPPI 2 km, výška ozveny).",
    x,
    H - 110,
  );

  drawFooter(ctx, "Dáta: verejné radarové kompozity");

  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png"),
  );
  return { dataUrl, blob };
}
