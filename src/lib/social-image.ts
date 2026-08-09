import { loadImage } from "@/lib/report-image";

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
  const img = await loadImage(squareDataUrl);
  if (!img) throw new Error("Grafiku sa nepodarilo načítať.");

  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");

  // deep atmospheric background
  const bg = ctx.createLinearGradient(0, 0, 0, STORY_H);
  bg.addColorStop(0, "#05080f");
  bg.addColorStop(0.5, "#070b14");
  bg.addColorStop(1, "#05080f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // soft cloud blobs
  const blobs = [
    { x: STORY_W * 0.2, y: STORY_H * 0.12, r: 600, alpha: 0.16 },
    { x: STORY_W * 0.8, y: STORY_H * 0.18, r: 500, alpha: 0.12 },
    { x: STORY_W * 0.5, y: STORY_H * 0.55, r: 750, alpha: 0.1 },
    { x: STORY_W * 0.2, y: STORY_H * 0.82, r: 550, alpha: 0.14 },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, `rgba(30, 41, 59, ${b.alpha})`);
    g.addColorStop(0.5, `rgba(15, 23, 42, ${b.alpha * 0.5})`);
    g.addColorStop(1, "rgba(7, 11, 20, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STORY_W, STORY_H);
  }

  // branded header
  const headerY = 140;
  ctx.textAlign = "center";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 52px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("SEVERE WEATHER", STORY_W / 2, headerY);
  ctx.fillStyle = "#5dade2";
  ctx.font = "900 52px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("SLOVAKIA", STORY_W / 2, headerY + 58);
  ctx.fillStyle = "rgba(148, 163, 184, 0.7)";
  ctx.font = "600 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("Aktuálna situácia · swsko.sk", STORY_W / 2, headerY + 100);

  // square graphic full width
  const size = STORY_W;
  const y = Math.round((STORY_H - size) / 2 + 40);
  ctx.drawImage(img, 0, y, size, size);

  // fades around the square
  const topFade = ctx.createLinearGradient(0, y - 120, 0, y);
  topFade.addColorStop(0, "rgba(5,8,15,1)");
  topFade.addColorStop(1, "rgba(5,8,15,0)");
  ctx.fillStyle = topFade;
  ctx.fillRect(0, y - 120, STORY_W, 120);

  const bottomFade = ctx.createLinearGradient(0, y + size, 0, y + size + 120);
  bottomFade.addColorStop(0, "rgba(5,8,15,0)");
  bottomFade.addColorStop(1, "rgba(5,8,15,1)");
  ctx.fillStyle = bottomFade;
  ctx.fillRect(0, y + size, STORY_W, 120);

  // branded footer
  const footerY = y + size + 180;
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  ctx.fillRect(0, STORY_H - 120, STORY_W, 120);
  ctx.fillStyle = "rgba(148, 163, 184, 0.8)";
  ctx.font = "600 30px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("swsko.sk  ·  info@swsko.sk", STORY_W / 2, footerY);
  ctx.fillStyle = "rgba(148, 163, 184, 0.5)";
  ctx.font = "600 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("Sledujte nás na Facebook a Instagrame", STORY_W / 2, footerY + 42);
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
