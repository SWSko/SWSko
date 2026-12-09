/** Fotky k hláseniam – spoločné pre formulár a galériu (bez servera). */

/** Ako dlho je fotka hlásenia dostupná; potom ju plánovač zmaže. */
export const REPORT_PHOTO_HOURS = 24;

/**
 * Adresa fotky z aktuálneho webu: hlásenie si pamätá doménu, z ktorej bola fotka
 * nahratá (napr. náhľad), no zobraziť ju chceme z tej istej domény ako stránku –
 * inak by ju prehliadač nevložil do generovaného obrázka.
 */
export function photoSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (typeof window !== "undefined" && /^\/api\/public\/(report|snow)-photo\//.test(u.pathname)) {
      return `${window.location.origin}${u.pathname}`;
    }
    return url;
  } catch {
    return url;
  }
}

/** Zmenší fotku na max. 1600 px a vráti JPEG v base64. */
export async function compressReportPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const dataUrl = c.toDataURL("image/jpeg", 0.8);
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}
