/**
 * Náhľadový obrázok pre zdieľanie (og:image) podľa adresy stránky.
 * Obrázky 1200×630 sú v public/og/ (generátor: scripts/og-images). Stránky
 * s vlastným obrázkom (články, predpovede, encyklopédia) ho prepíšu vo svojom head().
 */
const SITE = "https://swsko.sk";
/** Zvýš po pregenerovaní obrázkov, aby si siete načítali nové. */
const VERSION = "4";

const SECTIONS: Array<[prefix: string, image: string]> = [
  ["/radar-europa", "radar-europa"],
  ["/radar", "radar"],
  ["/widget/radar", "radar"],
  ["/druzica", "druzica"],
  ["/pocasie", "teplota"],
  ["/zrazky", "zrazky"],
  ["/vietor", "vietor"],
  ["/tlak", "tlak"],
  ["/blesky", "blesky"],
  ["/bleskova-bilancia", "bleskova-bilancia"],
  ["/odchylky", "odchylky"],
  ["/hlasenia", "hlasenia"],
  ["/predpoved-okresy", "okresy"],
  ["/predpovede", "predpovede"],
  ["/uspesnost", "predpovede"],
  ["/pribehy", "vietor"],
  ["/archiv", "bleskova-bilancia"],
  ["/rocne-statistiky", "rocne-statistiky"],
  ["/snehova-pokryvka", "sneh"],
  ["/vyskove-mapy", "vyskove-mapy"],
  ["/model-aladin", "model-aladin"],
  ["/obloha", "obloha"],
  ["/zemetrasenia", "zemetrasenia"],
  ["/aktuality", "aktuality"],
  ["/encyklopedia", "encyklopedia"],
  ["/diskusia", "diskusia"],
  ["/chat", "chat"],
  ["/mapa", "radar"],
  ["/media", "media"],
  ["/partneri", "partneri"],
  ["/tu-a-teraz", "tu-a-teraz"],
  ["/kontakt", "kontakt"],
  ["/nahlasit-chybu", "kontakt"],
  ["/podmienky", "podmienky"],
  ["/gdpr", "gdpr"],
  ["/cookies", "cookies"],
  ["/navod", "navod"],
  ["/hladanie", "hladanie"],
  ["/auth", "prihlasenie"],
  ["/reset-password", "prihlasenie"],
  ["/profil", "profil"],
  ["/vitaj", "profil"],
  ["/admin", "profil"],
  ["/deti/pre-ucitelky", "deti-ucitelky"],
  ["/deti/trieda", "deti-trieda"],
  ["/deti/kviz", "deti-kviz"],
];

/** Sekcie, ktoré majú aj vlastné obrázky pre CZ/AT/PL/HU. */
const COUNTRY_SECTIONS: Record<string, string> = {
  "/radar": "radar",
  "/druzica": "druzica",
  "/pocasie": "teplota",
  "/zrazky": "zrazky",
  "/vietor": "vietor",
  "/blesky": "blesky",
  "/hlasenia": "hlasenia",
  "/predpoved-okresy": "okresy",
};

export const KIDS_TOPIC_SLUGS = [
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
  "meranie",
];

const COUNTRY_PREFIX = /^\/(cz|at|pl|hu)(?=\/|$)/;

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

/** Názov obrázka (bez prípony) pre danú cestu. */
export function ogImageName(pathname: string): string {
  const clean = pathname.replace(/\/+$/, "") || "/";

  const cc = clean.match(COUNTRY_PREFIX)?.[1];
  if (cc) {
    const rest = clean.slice(cc.length + 1) || "/";
    if (rest === "/") return cc;
    const section = Object.entries(COUNTRY_SECTIONS).find(([prefix]) => matches(rest, prefix));
    return section ? `${cc}-${section[1]}` : cc;
  }

  // predpoveď okresu na čistej adrese /pocasie/zvolen
  if (clean.startsWith("/pocasie/")) return "okresy";

  for (const [prefix, image] of SECTIONS) if (matches(clean, prefix)) return image;

  if (matches(clean, "/deti")) {
    const [, , topic, sub] = clean.split("/");
    if (!topic || !KIDS_TOPIC_SLUGS.includes(topic)) return "deti";
    if (sub === "kviz") return `deti-${topic}-kviz`;
    if (sub === "pracovny-list") return `deti-${topic}-list`;
    return `deti-${topic}`;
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

/** Dnešný dátum v slovenskom čase (YYYY-MM-DD). */
export function todayKey(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bratislava" }).format(now);
}

/**
 * Dynamický náhľad predpovede s dátumom (kreslí server).
 * key = id predpovede alebo dátum YYYY-MM-DD pre zoznam predpovedí.
 */
export function forecastOgMeta(key: string) {
  const url = `${SITE}/api/public/og/predpoved/${encodeURIComponent(key)}.jpg`;
  return [
    { property: "og:image", content: url },
    { property: "og:image:secure_url", content: url },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { name: "twitter:image", content: url },
  ];
}
