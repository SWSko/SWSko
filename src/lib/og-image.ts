/**
 * Náhľadový obrázok pre zdieľanie (og:image) podľa adresy stránky.
 * Obrázky 1200×630 sú v public/og/. Stránky s vlastným obrázkom (články,
 * predpovede, encyklopédia) ho prepíšu vo svojom head().
 */
const SITE = "https://swsko.sk";
const VERSION = "1";

const SECTIONS: Array<[prefix: string, image: string]> = [
  ["/radar-europa", "radar-europa"],
  ["/radar", "radar"],
  ["/druzica", "druzica"],
  ["/pocasie", "teplota"],
  ["/zrazky", "zrazky"],
  ["/vietor", "vietor"],
  ["/blesky", "blesky"],
  ["/hlasenia", "hlasenia"],
  ["/predpoved-okresy", "okresy"],
  ["/predpovede", "predpovede"],
  ["/snehova-pokryvka", "sneh"],
  ["/vyskove-mapy", "vyskove-mapy"],
  ["/obloha", "obloha"],
  ["/aktuality", "aktuality"],
  ["/encyklopedia", "encyklopedia"],
  ["/diskusia", "diskusia"],
  ["/deti/pre-ucitelky", "deti-ucitelky"],
  ["/deti/trieda", "deti-trieda"],
  ["/deti/kviz", "deti-kviz"],
];

const KIDS_TOPICS = new Set([
  "oblaky",
  "dazd",
  "burka",
  "blesk",
  "krupy",
  "vietor",
  "sneh-mraz",
  "horucava",
  "hmla",
  "duha",
  "povodne",
]);

const COUNTRY_PREFIX = /^\/(cz|at|pl|hu)(?=\/|$)/;

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

/** Názov obrázka (bez prípony) pre danú cestu. */
export function ogImageName(pathname: string): string {
  const path = (pathname.replace(COUNTRY_PREFIX, "") || "/").replace(/\/+$/, "") || "/";
  for (const [prefix, image] of SECTIONS) if (matches(path, prefix)) return image;
  if (matches(path, "/deti")) {
    const topic = path.split("/")[2];
    return topic && KIDS_TOPICS.has(topic) ? `deti-${topic}` : "deti";
  }
  return "default";
}

export function ogImageUrl(pathname: string): string {
  return `${SITE}/og/${ogImageName(pathname)}.jpg?v=${VERSION}`;
}

/** Meta značky obrázka pre zdieľanie. */
export function ogImageMeta(pathname: string) {
  const url = ogImageUrl(pathname);
  return [
    { property: "og:image", content: url },
    { name: "twitter:image", content: url },
  ];
}
