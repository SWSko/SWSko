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

  // grafika sa vykreslí na plnú šírku, vertikálne mierne nad stredom (bezpečná zóna Story)
  const size = STORY_W;
  const y = Math.round((STORY_H - size) / 2);

  ctx.drawImage(img, 0, y, size, size);

  // jemné prechody nad a pod grafikou
  const topFade = ctx.createLinearGradient(0, y - 120, 0, y);
  topFade.addColorStop(0, "rgba(10,17,32,1)");
  topFade.addColorStop(1, "rgba(10,17,32,0)");
  ctx.fillStyle = topFade;
  ctx.fillRect(0, y - 120, STORY_W, 120);

  const bottomFade = ctx.createLinearGradient(0, y + size, 0, y + size + 120);
  bottomFade.addColorStop(0, "rgba(10,17,32,0)");
  bottomFade.addColorStop(1, "rgba(10,17,32,1)");
  ctx.fillStyle = bottomFade;
  ctx.fillRect(0, y + size, STORY_W, 120);

  ctx.textAlign = "center";
  ctx.fillStyle = "#e6edf7";
  ctx.font = "700 52px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("SEVERE WEATHER SLOVAKIA", STORY_W / 2, y - 170);
  ctx.fillStyle = "#93a4bd";
  ctx.font = "600 36px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("swsko.sk  ·  info@swsko.sk", STORY_W / 2, y + size + 210);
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
