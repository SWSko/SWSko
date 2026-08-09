import { loadImage } from "@/lib/report-image";

export type SocialFormat = "fb" | "story";

export const SOCIAL_LABELS: Record<SocialFormat, string> = {
  fb: "Facebook 1200 × 1200",
  story: "IG Story 1080 × 1920",
};

const STORY_W = 1080;
const STORY_H = 1920;

/** Prevedie štvorcovú grafiku na formát Instagram Story (1080×1920). */
export async function toStoryImage(
  squareDataUrl: string,
): Promise<{ dataUrl: string; blob: Blob }> {
  const img = await loadImage(squareDataUrl);
  if (!img) throw new Error("Grafiku sa nepodarilo načítať.");

  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");

  const grad = ctx.createLinearGradient(0, 0, 0, STORY_H);
  grad.addColorStop(0, "#0a1120");
  grad.addColorStop(0.5, "#0b1220");
  grad.addColorStop(1, "#0a1120");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  const margin = 40;
  const size = STORY_W - margin * 2;
  const y = Math.round((STORY_H - size) / 2);

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 40;
  ctx.drawImage(img, margin, y, size, size);
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 2;
  ctx.strokeRect(margin, y, size, size);

  ctx.fillStyle = "#93a4bd";
  ctx.textAlign = "center";
  ctx.font = "600 34px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("swsko.sk", STORY_W / 2, y + size + 90);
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
