/**
 * Automatický obrázok aktuality bez vlastného obrázka (1200×630 JPEG): kategória, nadpis,
 * popis a dátum. Podklad je public/og/novinky-podklad.jpg z generátora scripts/og-images.
 */
import jpeg from "jpeg-js";
import { plainText } from "@/lib/article-image";
import { createServerCanvasEnvironment } from "@/lib/canvas2d.server";
import { formatForecastDate, wrap } from "@/lib/forecast-og.server";

const W = 1200;
const H = 630;
const X = 60;
const TEXT_W = W - 2 * X;
const ACCENT = "#38bdf8";

/** Najviac `max` riadkov; skrátený text končí tromi bodkami. */
export function clampLines(lines: string[], max: number): string[] {
  if (lines.length <= max) return lines;
  const out = lines.slice(0, max);
  out[max - 1] = `${out[max - 1]!.replace(/[\s,.;:–-]+$/, "")}…`;
  return out;
}

export async function renderArticleOg(
  origin: string,
  input: { title: string; description: string; category: string; date: Date },
): Promise<Uint8Array> {
  const env = await createServerCanvasEnvironment(origin);
  const canvas = env.createCanvas();
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const bg = await env.loadImage("/og/novinky-podklad.jpg");
  if (bg) ctx.drawImage(bg, 0, 0, W, H);
  else {
    ctx.fillStyle = "#08101f";
    ctx.fillRect(0, 0, W, H);
  }
  const pill = (text: string, y: number, h: number, color: string, ink: string) => {
    ctx.beginPath();
    ctx.roundRect(X, y, ctx.measureText(text).width + 40, h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillText(text, X + 20, y + h / 2 + 1);
  };

  ctx.textBaseline = "middle";
  ctx.font = "700 20px Inter";
  pill(plainText(input.category) || "Aktuality", 136, 40, "rgba(56,189,248,0.22)", "#ffffff");

  // nadpis sa zmenšuje, kým sa nezmestí do troch riadkov
  const title = plainText(input.title) || "Aktualita";
  let size = 68;
  let lines: string[];
  do {
    ctx.font = `900 ${size}px Inter`;
    lines = wrap(ctx, title, TEXT_W);
  } while (lines.length > (size > 52 ? 2 : 3) && (size -= 4) >= 40);
  lines = clampLines(lines, 3);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  let y = 196;
  for (const line of lines) {
    y += Math.round(size * 1.12);
    ctx.fillText(line, X, y);
  }

  // popis vyplní zvyšok miesta nad pätou
  const lineH = 39;
  const room = Math.floor((H - 122 - (y + 18)) / lineH);
  ctx.font = "500 28px Inter";
  ctx.fillStyle = "#c3cfe0";
  y += 18;
  for (const line of clampLines(wrap(ctx, input.description, TEXT_W), Math.min(4, room))) {
    y += lineH;
    ctx.fillText(line, X, y);
  }

  ctx.textBaseline = "middle";
  ctx.font = "700 22px Inter";
  pill("swsko.sk/aktuality", H - 92, 46, ACCENT, "#04101f");
  ctx.textAlign = "right";
  ctx.fillStyle = "#c3cfe0";
  ctx.fillText(formatForecastDate(input.date), W - X, H - 68);

  const bmp = (
    canvas as unknown as { toBitmap(): { width: number; height: number; data: Uint8ClampedArray } }
  ).toBitmap();
  return new Uint8Array(
    jpeg.encode({ width: bmp.width, height: bmp.height, data: bmp.data }, 86).data,
  );
}
