/**
 * Obrázok aktuality „Čo je nové na webe“ (1200×630 JPEG) s kartičkami noviniek.
 * Podklad je public/og/novinky-podklad.jpg z generátora scripts/og-images.
 */
import jpeg from "jpeg-js";
import { createServerCanvasEnvironment } from "@/lib/canvas2d.server";
import { formatForecastDate } from "@/lib/forecast-og.server";
import type { ReleaseNote } from "@/lib/release-notes";

const W = 1200;
const H = 630;
const ACCENT = "#38bdf8";
/** Farba kartičky podľa časti webu. */
const AREA_COLOR: Record<string, string> = {
  Hlásenia: "#38bdf8",
  Upozornenia: "#fbbf24",
  Mapy: "#34d399",
  Predpovede: "#818cf8",
  Nápoveda: "#c084fc",
  "Pre deti": "#f472b6",
};

/** „a ďalšia 1 novinka“, „a ďalšie 3 novinky“, „a ďalších 5 noviniek“ */
export const moreLabel = (n: number) =>
  n === 1 ? "a ešte 1 novinka" : n < 5 ? `a ďalšie ${n} novinky` : `a ďalších ${n} noviniek`;

export async function renderReleaseOg(
  origin: string,
  input: { date: Date; notes: ReleaseNote[]; more: number },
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
  const pill = (text: string, x: number, y: number, h: number, bgColor: string, ink: string) => {
    ctx.beginPath();
    ctx.roundRect(x, y, ctx.measureText(text).width + 40, h, h / 2);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillText(text, x + 20, y + h / 2 + 1);
  };

  ctx.textBaseline = "middle";
  ctx.font = "700 20px Inter";
  pill("Novinky", 60, 148, 40, "rgba(56,189,248,0.22)", "#ffffff");
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  ctx.font = "900 72px Inter";
  ctx.fillText("Čo je nové", 60, 268);
  ctx.fillText("na webe", 60, 346);
  ctx.font = "700 26px Inter";
  ctx.fillStyle = ACCENT;
  ctx.fillText(formatForecastDate(input.date), 60, 404);
  ctx.textBaseline = "middle";
  ctx.font = "700 22px Inter";
  pill("swsko.sk", 60, H - 92, 46, ACCENT, "#04101f");

  // kartičky vpravo, zvislo na stred
  const [x, w, h, gap] = [590, 550, 96, 16];
  const n = input.notes.length;
  const total = n * h + (n - 1) * gap + (input.more ? 52 : 0);
  let y = Math.round((H - total) / 2);
  for (const note of input.notes) {
    const color = AREA_COLOR[note.area] ?? ACCENT;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 22);
    ctx.fillStyle = "#13213b";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // fajka v krúžku
    const [cx, cy] = [x + 50, y + h / 2];
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy + 1);
    ctx.lineTo(cx - 3, cy + 9);
    ctx.lineTo(cx + 12, cy - 8);
    ctx.strokeStyle = "#04101f";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.font = "700 19px Inter";
    ctx.fillStyle = color;
    ctx.fillText(note.area, x + 96, y + 31);
    let size = 27;
    do ctx.font = `700 ${size}px Inter`;
    while (ctx.measureText(note.title).width > w - 120 && --size > 18);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(note.title, x + 96, y + 64);
    y += h + gap;
  }
  if (input.more) {
    ctx.font = "700 22px Inter";
    ctx.fillStyle = "#c3cfe0";
    ctx.fillText(moreLabel(input.more), x + 96, y + 18);
  }

  const bmp = (
    canvas as unknown as { toBitmap(): { width: number; height: number; data: Uint8ClampedArray } }
  ).toBitmap();
  return new Uint8Array(
    jpeg.encode({ width: bmp.width, height: bmp.height, data: bmp.data }, 86).data,
  );
}
