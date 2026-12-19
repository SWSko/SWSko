import logoAsset from "@/assets/logo.png.asset.json";
import { PALETTE, drawCloudScape, loadImage, roundRect } from "@/lib/report-image";

/** Formáty zdieľania predpovede okresu: príspevok 4:5 a Story 9:16. */
export type DistrictImageFormat = "post" | "story";
export const DISTRICT_IMAGE_SIZE: Record<DistrictImageFormat, { w: number; h: number }> = {
  post: { w: 1080, h: 1350 },
  story: { w: 1080, h: 1920 },
};

export type DistrictImageDay = {
  label: string;
  date: string;
  code: number | null;
  tmax: number | null;
  tmin: number | null;
  precip: number | null;
  snow: number | null;
  storm: number | null;
  gust: number | null;
  risk: string | null;
};

const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";
const M = 56;

/** WMO kód → emoji (kreslí systémové písmo, netreba ikony). */
function codeEmoji(code: number | null): string {
  if (code == null) return "🌡️";
  if (code === 0) return "☀️";
  if (code <= 2) return "⛅";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "🌨️";
  if (code >= 95) return "⛈️";
  if (code >= 51) return "🌧️";
  return "☁️";
}

const fmt = (v: number, digits = 0) => {
  const f = 10 ** digits;
  const r = Math.round(v * f) / f;
  return (r === 0 ? 0 : r).toLocaleString("sk-SK", { maximumFractionDigits: digits });
};

/** Vykreslí predpoveď okresu (až 7 dní) ako obrázok na sociálne siete. */
export async function renderDistrictForecastImage(
  okres: string,
  days: DistrictImageDay[],
  format: DistrictImageFormat,
): Promise<{ dataUrl: string; blob: Blob }> {
  const { w: W, h: H } = DISTRICT_IMAGE_SIZE[format];
  const story = format === "story";
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");

  await drawCloudScape(ctx, W, H);
  const logo = await loadImage(logoAsset.url);

  // hlavička
  const headY = story ? 120 : 64;
  const logoSize = 64;
  if (logo) {
    ctx.save();
    roundRect(ctx, M, headY, logoSize, logoSize, 14);
    ctx.clip();
    ctx.drawImage(logo, M, headY, logoSize, logoSize);
    ctx.restore();
  }
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 22px ${FONT}`;
  ctx.letterSpacing = "2px";
  ctx.fillText("SEVERE WEATHER SLOVAKIA", M + logoSize + 18, headY + 28);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = `500 18px ${FONT}`;
  ctx.fillText("Predpoveď počasia podľa okresov", M + logoSize + 18, headY + 54);

  // názov okresu
  const titleY = headY + (story ? 190 : 150);
  ctx.beginPath();
  ctx.roundRect(M, titleY - 52, 8, 64, 4);
  ctx.fillStyle = PALETTE.accent;
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 ${story ? 76 : 64}px ${FONT}`;
  ctx.letterSpacing = "-1px";
  ctx.fillText(okres.toUpperCase(), M + 28, titleY, W - M * 2 - 28);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 22px ${FONT}`;
  const made = new Date().toLocaleString("sk-SK", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  ctx.fillText(`Predpoveď na ${days.length} dní · zhoda modelov · ${made}`, M + 28, titleY + 42);

  // riadky dní
  const footH = story ? 220 : 130;
  const top = titleY + 84;
  const avail = H - footH - top;
  const gap = 12;
  const rowH = Math.min(story ? 170 : 150, (avail - gap * (days.length - 1)) / days.length);
  const blockH = rowH * days.length + gap * (days.length - 1);
  let y = top + Math.max(0, (avail - blockH) / 2);
  const scale = rowH / 150;

  for (const d of days) {
    roundRect(ctx, M, y, W - M * 2, rowH, 22);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const mid = y + rowH / 2;
    // deň
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 ${Math.round(34 * scale)}px ${FONT}`;
    ctx.fillText(d.label, M + 28, mid - 4 * scale);
    ctx.fillStyle = d.risk ? "#fbbf24" : PALETTE.subtle;
    ctx.font = `600 ${Math.round(20 * scale)}px ${FONT}`;
    ctx.fillText(d.risk ?? d.date, M + 28, mid + 28 * scale, 300);

    // ikona
    ctx.textAlign = "center";
    ctx.font = `${Math.round(64 * scale)}px ${FONT}`;
    ctx.fillText(codeEmoji(d.code), M + 400, mid + 22 * scale);

    // teploty
    ctx.textAlign = "right";
    ctx.font = `900 ${Math.round(48 * scale)}px ${FONT}`;
    ctx.fillStyle = "#fca5a5";
    const tx = M + 640;
    ctx.fillText(d.tmax != null ? `${fmt(d.tmax)}°` : "–", tx, mid + 6 * scale);
    ctx.font = `700 ${Math.round(30 * scale)}px ${FONT}`;
    ctx.fillStyle = "#93c5fd";
    ctx.fillText(d.tmin != null ? `${fmt(d.tmin)}°` : "–", tx, mid + 44 * scale);

    // zrážky, búrky, vietor
    const lines: string[] = [];
    if ((d.snow ?? 0) >= 0.5) lines.push(`❄️ ${fmt(d.snow!, 1)} cm`);
    else if ((d.precip ?? 0) >= 0.1) lines.push(`💧 ${fmt(d.precip!, 1)} mm`);
    else lines.push("💧 sucho");
    if ((d.storm ?? 0) >= 20) lines.push(`⚡ ${fmt(d.storm!)} %`);
    else if ((d.gust ?? 0) >= 40) lines.push(`💨 ${fmt(d.gust!)} km/h`);
    ctx.textAlign = "left";
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 ${Math.round(26 * scale)}px ${FONT}`;
    const lx = M + 700;
    if (lines.length === 1) ctx.fillText(lines[0], lx, mid + 10 * scale);
    else {
      ctx.fillText(lines[0], lx, mid - 6 * scale);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(lines[1], lx, mid + 32 * scale);
    }
    y += rowH + gap;
  }

  // pätička
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(M, H - footH + 24, W - M * 2, 1);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 ${story ? 32 : 26}px ${FONT}`;
  ctx.fillText(`swsko.sk/pocasie`, M, H - footH + (story ? 84 : 70));
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = `500 ${story ? 20 : 17}px ${FONT}`;
  ctx.fillText(
    "Automatické výstupy modelov, nie oficiálna predpoveď. Sleduj upozornenia SHMÚ.",
    M,
    H - footH + (story ? 124 : 102),
    W - M * 2,
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

export function districtImageFilename(okres: string, format: DistrictImageFormat): string {
  const slug = okres
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  return `sws-predpoved-${slug}-${format === "story" ? "story" : "prispevok"}.png`;
}
