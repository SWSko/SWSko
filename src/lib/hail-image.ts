import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import {
  createCanvas,
  drawAtmosphericBackground,
  drawBaseMap,
  drawChip,
  drawFooter,
  drawGlassPanel,
  drawHeader,
  drawSectionTitle,
  drawTitle,
  IMG_H,
  IMG_W,
  loadImage,
  PALETTE,
  roundRect,
  type ReportImageResult,
} from "@/lib/report-image";
import {
  fmtHail,
  HAIL_CLASSES,
  hailClass,
  hailCount,
  hailPeriod,
  hailWhen,
  layoutHailCards,
  topHail,
  type HailReport,
} from "@/lib/hail";

const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";
const BADGE_H = 26;

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Obrázok 1200 × 1200: mapa okresov s fotkami krúp a tri najväčšie krúpy. */
export async function renderHailImage(
  geo: FeatureCollection,
  list: HailReport[],
): Promise<ReportImageResult> {
  const { canvas, ctx } = createCanvas();
  await drawAtmosphericBackground(ctx);
  const sorted = [...list].sort((a, b) => b.size_cm - a.size_cm);
  const [logo, ...photos] = await Promise.all([
    loadImage(logoAsset.url),
    ...sorted.map((r) => (r.photoUrl ? loadImage(r.photoUrl) : null)),
  ]);
  const missing = sorted.filter((r, i) => r.photoUrl && !photos[i]).length;
  if (missing) throw new Error("Niektoré fotky sa nepodarilo načítať. Obnov stránku a skús znova.");

  drawHeader(ctx, logo, "Mapa krúp");
  drawTitle(
    ctx,
    "Nahlásené krúpy",
    [hailCount(list.length), hailPeriod(list)].filter(Boolean).join("  ·  "),
    hailClass(sorted[0]?.size_cm ?? 0).color,
  );
  let lx = 48;
  for (const c of HAIL_CLASSES) lx += drawChip(ctx, lx, 200, c.label, c.color) + 12;

  const box = { x: 48, y: 256, w: IMG_W - 96, h: 610 };
  const project = await drawBaseMap(ctx, geo, box, () => PALETTE.land, { view: null });

  // pri mnohých hláseniach menšie fotky, aby sa zmestili
  const side = list.length <= 12 ? 104 : list.length <= 25 ? 82 : 62;
  const cards = sorted.map((r, i) => {
    const [x, y] = project(r.lon, r.lat);
    return { x, y, w: Math.max(side, 72), h: photos[i] ? side + BADGE_H : BADGE_H };
  });
  const pos = layoutHailCards(cards, box);
  sorted.forEach((r, i) => {
    const c = cards[i]!;
    const p = pos[i]!;
    ctx.strokeStyle = hailClass(r.size_cm).color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(p.x + c.w / 2, p.y + c.h / 2);
    ctx.stroke();
  });
  sorted.forEach((r, i) => {
    const c = cards[i]!;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = hailClass(r.size_cm).color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  });
  for (let i = sorted.length - 1; i >= 0; i--) {
    const { w, h } = cards[i]!;
    const { x, y } = pos[i]!;
    const img = photos[i];
    const cls = hailClass(sorted[i]!.size_cm);
    ctx.save();
    roundRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = cls.color;
    ctx.fill();
    ctx.clip();
    if (img) {
      const ph = h - BADGE_H;
      const s = Math.max(w / img.width, ph / img.height);
      const sw = w / s;
      const sh = ph / s;
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, ph);
    }
    ctx.restore();
    roundRect(ctx, x, y, w, h, 10);
    ctx.strokeStyle = cls.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = cls.ink;
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fmtHail(sorted[i]!.size_cm), x + w / 2, y + h - BADGE_H / 2 + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  // tri najväčšie krúpy
  const py = 880;
  drawGlassPanel(ctx, 48, py, IMG_W - 96, IMG_H - 96 - py, 16);
  drawSectionTitle(ctx, "Najväčšie nahlásené krúpy", 72, py + 34);
  const colW = (IMG_W - 144) / 3;
  topHail(list).forEach((r, i) => {
    const x = 72 + i * colW;
    ctx.fillStyle = hailClass(r.size_cm).color;
    ctx.fillRect(x, py + 56, 5, 104);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 42px ${FONT}`;
    ctx.fillText(fmtHail(r.size_cm), x + 20, py + 92);
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(fit(ctx, r.place, colW - 40), x + 20, py + 126);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 18px ${FONT}`;
    const more = [r.okres ? `okres ${r.okres}` : "", hailWhen(r)].filter(Boolean).join(" · ");
    ctx.fillText(fit(ctx, more, colW - 40), x + 20, py + 154);
  });
  const authors = [...new Set(sorted.flatMap((r) => (r.photoUrl && r.author ? [r.author] : [])))];
  if (authors.length) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText(fit(ctx, `Foto: ${authors.join(", ")}`, IMG_W - 144), 72, py + 200);
  }
  drawFooter(ctx, "Severe Weather Slovakia");

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}
