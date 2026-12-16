import type { FeatureCollection } from "geojson";
import logoAsset from "@/assets/logo.png.asset.json";
import { PALETTE, drawCloudScape, loadImage, roundRect } from "@/lib/report-image";

/** Spoločná kostra Instagram Story exportov — rovnaký dizajn ako FB, len na výšku. */
export const STORY_W = 1080;
export const STORY_H = 1920;
export const STORY_M = 48;
const SCALE = 2;

export const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";

export function createStoryCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = STORY_W * SCALE;
  canvas.height = STORY_H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");
  ctx.scale(SCALE, SCALE);
  return { canvas, ctx };
}

export function drawStoryHeader(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  subtitle: string,
) {
  const logoSize = 56;
  const logoX = STORY_M;
  const logoY = 80;
  if (logo) {
    ctx.save();
    roundRect(ctx, logoX, logoY, logoSize, logoSize, 12);
    ctx.clip();
    ctx.drawImage(logo, logoX, logoY, logoSize, logoSize);
    ctx.restore();
  }
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 20px ${FONT}`;
  ctx.letterSpacing = "2px";
  ctx.fillText("SEVERE WEATHER SLOVAKIA", logoX + logoSize + 16, logoY + 26);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = `500 15px ${FONT}`;
  ctx.fillText(subtitle, logoX + logoSize + 16, logoY + 48);

  const now = new Date();
  const dateStr = now.toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeStr = now.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });
  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(timeStr, STORY_W - STORY_M, logoY + 30);
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = `500 15px ${FONT}`;
  ctx.fillText(dateStr, STORY_W - STORY_M, logoY + 52);
  ctx.textAlign = "left";
}

export function drawStoryTitle(
  ctx: CanvasRenderingContext2D,
  title: string,
  meta: string,
  accent: string,
  y: number,
) {
  ctx.textBaseline = "alphabetic";
  ctx.beginPath();
  ctx.roundRect(STORY_M, y - 34, 6, 44, 3);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `900 46px ${FONT}`;
  ctx.letterSpacing = "-1px";
  ctx.fillText(title.toUpperCase(), STORY_M + 22, y);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText(meta, STORY_M + 22, y + 30);
}

export function drawStoryFooter(ctx: CanvasRenderingContext2D, rightText: string) {
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(STORY_M, STORY_H - 116, STORY_W - STORY_M * 2, 1);
  ctx.fillStyle = PALETTE.subtle;
  ctx.font = `600 17px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("swsko.sk  ·  info@swsko.sk", STORY_M, STORY_H - 86);
  ctx.font = `500 14px ${FONT}`;
  ctx.fillText(
    "Facebook: Severe Weather Slovakia  ·  Instagram: @severe_weather_slovakia",
    STORY_M,
    STORY_H - 64,
  );
  ctx.textAlign = "right";
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText(rightText, STORY_W - STORY_M, STORY_H - 80);
  ctx.textAlign = "left";
}

/** Načíta logo + okresy naraz (rovnako ako FB export). */
export async function loadStoryAssets(geoUrl = "/data/sk-districts.geojson"): Promise<{
  logo: HTMLImageElement | null;
  geo: FeatureCollection;
}> {
  const [logo, geo] = await Promise.all([
    loadImage(logoAsset.url),
    fetch(geoUrl).then((r) => r.json() as Promise<FeatureCollection>),
  ]);
  return { logo, geo };
}

export async function storyBackground(ctx: CanvasRenderingContext2D) {
  await drawCloudScape(ctx, STORY_W, STORY_H);
}

export async function canvasToResult(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png");
  });
  return { dataUrl: canvas.toDataURL("image/png"), blob };
}

/** Skráti text na maximálnu šírku (font musí byť nastavený vopred). */
export function ellipsize(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}
