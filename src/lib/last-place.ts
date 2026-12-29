/** Posledné zvolené miesto v tomto prehliadači (úvod aj stránky predpovedí). */
export const LAST_OKRES = "sws-forecast-okres";
const LAST_OBEC = "sws-forecast-obec";

export type Place = { okres: string; obec: string | null };

/** Uloží okres a prípadne obec; výber samotného okresu predošlú obec zruší. */
export function rememberPlace(okres: string, obec: string | null = null): void {
  try {
    localStorage.setItem(LAST_OKRES, okres);
    if (obec) localStorage.setItem(LAST_OBEC, JSON.stringify({ n: obec, o: okres }));
    else localStorage.removeItem(LAST_OBEC);
  } catch {
    /* súkromný režim */
  }
}

export function readPlace(): Place | null {
  try {
    const okres = localStorage.getItem(LAST_OKRES);
    if (!okres) return null;
    const saved = JSON.parse(localStorage.getItem(LAST_OBEC) ?? "null") as {
      n?: unknown;
      o?: unknown;
    } | null;
    // obec platí len spolu so svojím okresom
    return { okres, obec: saved?.o === okres && typeof saved.n === "string" ? saved.n : null };
  } catch {
    return null;
  }
}
