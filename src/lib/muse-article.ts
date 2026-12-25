import { z } from "zod";

/** Aktuality, ktoré píše AI agent Muse z našich príspevkov na Facebooku. */
export const MUSE_AUTHOR = "Muse";
export const MUSE_DAILY_LIMIT = 10;

const FB_HOST = /(^|\.)(facebook\.com|fb\.com)$/;
const IMAGE_HOST = /(^|\.)fbcdn\.net$/;

/** Stály kľúč príspevku z jeho adresy (bez sledovacích parametrov); null = nie je to príspevok na FB. */
export function fbPostKey(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !FB_HOST.test(url.hostname)) return null;
  for (const p of ["story_fbid", "fbid", "v"]) {
    const id = url.searchParams.get(p);
    if (id && /^[\w.-]+$/.test(id)) return id;
  }
  const parts = url.pathname.split("/").filter(Boolean);
  const last = parts.at(-1) ?? "";
  // samotná stránka (facebook.com/nazov) nie je príspevok
  return parts.length >= 2 && /^[\w.-]{5,}$/.test(last) ? last : null;
}

/** Obrázok berieme len z úložiska Facebooku, aby server nesťahoval ľubovoľné adresy. */
export function isFbImageUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.port && IMAGE_HOST.test(url.hostname);
  } catch {
    return false;
  }
}

/** Typ obrázka podľa prvých bajtov (hlavičke cudzieho servera neveríme). */
export function imageType(b: Uint8Array): { ext: string; mime: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
    return { ext: "png", mime: "image/png" };
  const s = (from: number) => String.fromCharCode(...b.slice(from, from + 4));
  if (s(0) === "RIFF" && s(8) === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}

/** Čistý text s odsekmi: bez HTML, obrázkov a značiek Markdownu, ktoré stránka nevie zobraziť. */
export function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$1 ($2)")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const text = (min: number, max: number) =>
  z.string().max(max).transform(cleanText).pipe(z.string().min(min).max(max));

export const museArticleSchema = z.object({
  title: text(5, 140),
  perex: text(0, 300).optional(),
  content: text(80, 10_000),
  facebook_url: z
    .string()
    .max(1000)
    .refine((v) => fbPostKey(v) !== null, "Nie je to odkaz na príspevok na Facebooku"),
  image_url: z
    .string()
    .max(3000)
    .refine(isFbImageUrl, "Obrázok musí byť z Facebooku (fbcdn.net)")
    .optional(),
});

/** Z toho istého príspevku vznikne vždy to isté ID, takže ho databáza druhýkrát neprijme. */
export async function articleIdForPost(key: string): Promise<string> {
  const hash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`muse:${key}`)),
  ).slice(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x80;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = [...hash].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/** Koncept, kým sa v Lovable nenastaví MUSE_PUBLISH=1. */
export const museStatus = (flag: string | undefined): "draft" | "published" =>
  flag === "1" ? "published" : "draft";
