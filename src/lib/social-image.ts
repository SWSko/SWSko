import logoAsset from "@/assets/logo.png.asset.json";
import { drawCloudScape, loadImage, roundRect } from "@/lib/report-image";

export type SocialFormat = "fb" | "story";

export const SOCIAL_LABELS: Record<SocialFormat, string> = {
  fb: "Facebook 1200 × 1200",
  story: "IG Story 1080 × 1920",
};

const STORY_W = 1080;
const STORY_H = 1920;

/** Prevedie štvorcovú grafiku na formát Instagram Story (1080×1920) s rovnakým dark storm vizuálnym jazykom. */
export async function toStoryImage(
  squareDataUrl: string,
): Promise<{ dataUrl: string; blob: Blob }> {
  const [img, logo] = await Promise.all([loadImage(squareDataUrl), loadImage(logoAsset.url)]);
  if (!img) throw new Error("Grafiku sa nepodarilo načítať.");

  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");

  // pozadie so siluetou oblakov
  drawCloudScape(ctx, STORY_W, STORY_H);

  // logo v ľavom hornom rohu + značka
  const logoSize = 76;
  const logoX = 72;
  const logoY = 120;
  if (logo) {
    ctx.save();
    roundRect(ctx, logoX, logoY, logoSize, logoSize, 16);
    ctx.clip();
    ctx.drawImage(logo, logoX, logoY, logoSize, logoSize);
    ctx.restore();
  }
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 26px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.letterSpacing = "2px";
  ctx.fillText("SEVERE WEATHER", logoX + logoSize + 20, logoY + 34);
  ctx.fillStyle = "#5dade2";
  ctx.fillText("SLOVAKIA", logoX + logoSize + 20, logoY + 66);
  ctx.letterSpacing = "0px";

  // hlavná grafika (štvorec) v strede, orezaná do zaoblenej karty
  const size = STORY_W - 96;
  const gx = 48;
  const gy = Math.round((STORY_H - size) / 2 + 40);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 18;
  roundRect(ctx, gx, gy, size, size, 36);
  ctx.fillStyle = "#070b14";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, gx, gy, size, size, 36);
  ctx.clip();
  ctx.drawImage(img, gx, gy, size, size);
  ctx.restore();

  ctx.save();
  roundRect(ctx, gx, gy, size, size, 36);
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // pätička
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(72, STORY_H - 190, STORY_W - 144, 1);
  ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
  ctx.font = "700 34px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("swsko.sk", STORY_W / 2, STORY_H - 128);
  ctx.fillStyle = "rgba(148, 163, 184, 0.6)";
  ctx.font = "500 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("Aktuálna poveternostná situácia na Slovensku", STORY_W / 2, STORY_H - 88);
  ctx.textAlign = "left";

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

/** Doplní k názvu súboru príponu formátu. */
export function withFormatSuffix(filename: string, format: SocialFormat): string {
  const suffix = format === "story" ? "-story-1080x1920" : "-fb-1200x1200";
  return filename.replace(/\.png$/i, `${suffix}.png`);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
