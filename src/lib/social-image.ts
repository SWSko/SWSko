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
  const logoSize = 84;
  const logoX = 72;
  const logoY = 150;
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
  ctx.font = "800 30px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.letterSpacing = "3px";
  ctx.fillText("SEVERE WEATHER", logoX + logoSize + 22, logoY + 38);
  ctx.fillStyle = "#5dade2";
  ctx.fillText("SLOVAKIA", logoX + logoSize + 22, logoY + 74);
  ctx.letterSpacing = "0px";

  // hlavná grafika na plnú šírku, vertikálne vycentrovaná
  const size = STORY_W;
  const gy = Math.round((STORY_H - size) / 2 + 30);
  ctx.drawImage(img, 0, gy, size, size);

  // mäkké prechody nad a pod grafikou, aby splynula s pozadím
  const top = ctx.createLinearGradient(0, gy, 0, gy + 90);
  top.addColorStop(0, "rgba(8,14,25,0.95)");
  top.addColorStop(1, "rgba(8,14,25,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, gy, STORY_W, 90);

  const bottom = ctx.createLinearGradient(0, gy + size - 90, 0, gy + size);
  bottom.addColorStop(0, "rgba(8,14,25,0)");
  bottom.addColorStop(1, "rgba(8,14,25,0.95)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, gy + size - 90, STORY_W, 90);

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
