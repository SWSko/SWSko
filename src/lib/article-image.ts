import { stripImageMarkers } from "@/lib/inline-images";

/** Text na obrázok: bez značiek obrázkov a videí, HTML, emoji (písmo ich nemá) a zalomení. */
export function plainText(text: string): string {
  return stripImageMarkers(text)
    .replace(/<[^>]*>/g, " ")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Popis aktuality: perex, a keď chýba, začiatok článku bez zopakovaného dátumu a nadpisu. */
export function articleDescription(a: {
  title: string;
  perex: string | null;
  content: string;
}): string {
  const perex = plainText(a.perex ?? "");
  if (perex) return perex;
  const title = plainText(a.title);
  const text = plainText(a.content).replace(/^\d{1,2}\.\s?\d{1,2}\.\s?\d{4}\s+/, "");
  return title && text.startsWith(`${title} `) ? text.slice(title.length).trim() : text;
}

/**
 * Obrázok aktuality; keď ho autor nepridal, adresa automaticky nakresleného s nadpisom
 * a popisom. `v` sa mení úpravou článku, aby sa neukazoval starý obrázok z pamäte.
 */
export function articleImage(a: {
  slug: string;
  image_url: string | null;
  updated_at?: string | null;
}): string {
  if (a.image_url) return a.image_url;
  const v = Date.parse(a.updated_at ?? "");
  return `https://swsko.sk/api/public/og/aktualita/${encodeURIComponent(a.slug)}.jpg${Number.isNaN(v) ? "" : `?v=${v}`}`;
}
