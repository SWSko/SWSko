/** Koláž z hotových grafík SWS (administrácia). */
import { drawCloudScape, loadImage, roundRect } from "@/lib/report-image";

export const COLLAGE_MAX = 4;
export type CollageLayout = "row" | "column" | "grid" | "story";

/** Strana jednej grafiky a medzera medzi nimi [px]. */
const TILE = 1200;
const GAP = 24;
const STORY = { w: 1080, h: 1920 };

/** Rozloženia, ktoré dávajú zmysel pre daný počet obrázkov (prvé je predvolené). */
export function collageLayouts(count: number): CollageLayout[] {
  if (count === 2) return ["row", "column", "story"];
  return count === 3 ? ["row", "column", "grid"] : ["grid", "row", "column"];
}

/** Rozmery plátna a štvorcové políčka; neúplný posledný rad mriežky je vycentrovaný. */
export function collageCells(count: number, layout: CollageLayout) {
  const cols = layout === "row" ? count : layout === "grid" ? 2 : 1;
  const rows = Math.ceil(count / cols);
  const story = layout === "story";
  const size = story
    ? Math.min(STORY.w - 2 * GAP, Math.floor((STORY.h - GAP * (rows + 1)) / rows))
    : TILE;
  const w = story ? STORY.w : cols * size + GAP * (cols + 1);
  const h = story ? STORY.h : rows * size + GAP * (rows + 1);
  const top = (h - rows * size - GAP * (rows - 1)) / 2;
  const cells = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, count - row * cols);
    const left = (w - inRow * size - GAP * (inRow - 1)) / 2;
    return { x: left + (i - row * cols) * (size + GAP), y: top + row * (size + GAP), size };
  });
  return { w, h, cells };
}

/** Poskladá obrázky v danom poradí; iný pomer strán než štvorec sa do políčka zmestí celý. */
export async function renderCollage(sources: string[], layout: CollageLayout): Promise<Blob> {
  const images = await Promise.all(sources.map((src) => loadImage(src)));
  const { w, h, cells } = collageCells(sources.length, layout);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas nie je dostupný.");
  await drawCloudScape(ctx, w, h);
  ctx.imageSmoothingQuality = "high";
  images.forEach((img, i) => {
    if (!img) throw new Error(`Obrázok č. ${i + 1} sa nepodarilo načítať.`);
    const { x, y, size } = cells[i]!;
    const k = size / Math.max(img.width, img.height);
    const iw = img.width * k;
    const ih = img.height * k;
    const ix = x + (size - iw) / 2;
    const iy = y + (size - ih) / 2;
    ctx.save();
    roundRect(ctx, ix, iy, iw, ih, 20);
    ctx.clip();
    ctx.drawImage(img, ix, iy, iw, ih);
    ctx.restore();
  });
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export zlyhal."))), "image/png"),
  );
}

export function collageFilename(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `sws-kolaz-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.png`;
}
