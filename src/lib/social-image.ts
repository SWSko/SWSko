import logoAsset from "@/assets/logo.png.asset.json";
import { drawCloudScape, loadImage, roundRect } from "@/lib/report-image";

export type SocialFormat = "fb" | "story";

export const SOCIAL_LABELS: Record<SocialFormat, string> = {
  fb: "Facebook 1200 × 1200",
  story: "IG Story 1080 × 1920",
};

const STORY_W = 1080;
const STORY_H = 1920;

/** Pásma zdrojovej štvorcovej grafiky (v 1200-jednotkovom priestore). */
const BANDS = [
  { sy: 0, sh: 190 }, // hlavička + titulok
  { sy: 190, sh: 652 }, // mapa
  { sy: 842, sh: 288 }, // legenda / zoznam
] as const;

/** Vloží pásmo grafiky s mäkko vyblednutými okrajmi, aby splynulo s pozadím. */
function drawFeatheredBand(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  band: { sy: number; sh: number },
  dy: number,
  dh: number,
) {
  const f = img.width / 1200;
  const off = document.createElement("canvas");
  off.width = STORY_W;
  off.height = Math.round(dh);
  const octx = off.getContext("2d");
  if (!octx) return;
  octx.drawImage(img, 0, band.sy * f, img.width, band.sh * f, 0, 0, off.width, off.height);

  // mäkké vyblednutie okrajov
  octx.globalCompositeOperation = "destination-out";
  const fade = 56;
  const vert = octx.createLinearGradient(0, 0, 0, off.height);
  const stop = Math.min(0.5, fade / off.height);
  vert.addColorStop(0, "rgba(0,0,0,1)");
  vert.addColorStop(stop, "rgba(0,0,0,0)");
  vert.addColorStop(1 - stop, "rgba(0,0,0,0)");
  vert.addColorStop(1, "rgba(0,0,0,1)");
  octx.fillStyle = vert;
  octx.fillRect(0, 0, off.width, off.height);

  const horiz = octx.createLinearGradient(0, 0, off.width, 0);
  horiz.addColorStop(0, "rgba(0,0,0,0.9)");
  horiz.addColorStop(0.04, "rgba(0,0,0,0)");
  horiz.addColorStop(0.96, "rgba(0,0,0,0)");
  horiz.addColorStop(1, "rgba(0,0,0,0.9)");
  octx.fillStyle = horiz;
  octx.fillRect(0, 0, off.width, off.height);
  octx.globalCompositeOperation = "source-over";

  ctx.drawImage(off, 0, dy);
}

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
  await drawCloudScape(ctx, STORY_W, STORY_H);

  // obsah rozložený rovnomerne po celej výške: hlavička, mapa, legenda
  const scale = STORY_W / 1200;
  const heights = BANDS.map((b) => b.sh * scale);
  const contentTop = 150;
  const contentBottom = STORY_H - 380;
  const gap = (contentBottom - contentTop - heights.reduce((a, b) => a + b, 0)) / (BANDS.length - 1);
  let y = contentTop;
  BANDS.forEach((band, i) => {
    drawFeatheredBand(ctx, img, band, y, heights[i]);
    y += heights[i] + gap;
  });

  // pätička s logom a doménou
  ctx.textBaseline = "alphabetic";
  const logoSize = 84;
  const footerY = STORY_H - 170;
  if (logo) {
    ctx.save();
    roundRect(ctx, (STORY_W - logoSize) / 2, footerY - logoSize - 24, logoSize, logoSize, 18);
    ctx.clip();
    ctx.drawImage(logo, (STORY_W - logoSize) / 2, footerY - logoSize - 24, logoSize, logoSize);
    ctx.restore();
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 40px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.letterSpacing = "2px";
  ctx.fillText("SEVERE WEATHER SLOVAKIA", STORY_W / 2, footerY + 34);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = "rgba(93, 173, 226, 0.9)";
  ctx.font = "600 30px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("swsko.sk", STORY_W / 2, footerY + 82);
  ctx.fillStyle = "rgba(148, 163, 184, 0.7)";
  ctx.font = "500 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("info@swsko.sk", STORY_W / 2, footerY + 122);
  ctx.fillStyle = "rgba(148, 163, 184, 0.5)";
  ctx.font = "500 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    "Facebook: Severe Weather Slovakia  ·  IG: @severe_weather_slovakia",
    STORY_W / 2,
    footerY + 158,
  );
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
