import type { CountryCode } from "@/lib/countries";

/** Krajiny, ktoré majú vlastnú sadu stránok pod predponou (/cz, /at, /hu, /pl). */
export type NeighborCountry = Exclude<CountryCode, "SK">;

export type CountryPage =
  "blesky" | "hlasenia" | "pocasie" | "predpoved-okresy" | "radar" | "vietor" | "zrazky";

/** Predpona cesty a zároveň časť prekladových kľúčov (map.page.cz.…). */
export const COUNTRY_SLUG = {
  CZ: "cz",
  AT: "at",
  HU: "hu",
  PL: "pl",
} as const satisfies Record<NeighborCountry, string>;

type PageMeta = { title: string; description: string; ogTitle: string; ogDescription: string };

/** Titulky a popisy stránok pre vyhľadávače a zdieľanie — pre každú krajinu vlastné znenie. */
const PAGE_META: Record<NeighborCountry, Record<CountryPage, PageMeta>> = {
  CZ: {
    blesky: {
      title: "Mapa bleskov v Česku — Severe Weather Slovakia",
      description:
        "Živá mapa bleskových výbojov nad Českom podľa okresov. Búrkové okresy sa zvýraznia pri 5 výbojoch za 15 minút.",
      ogTitle: "Mapa bleskov v Česku — SWS",
      ogDescription: "Živé bleskové výboje nad Českom.",
    },
    hlasenia: {
      title: "Mapa hlásení počasia v Česku — SWS",
      description:
        "Aktuálne hlásenia počasia z Česka na mape okresov. Búrky, dážď, vietor či krupobitie nahlásite priamo z mapy.",
      ogTitle: "Mapa hlásení počasia v Česku — SWS",
      ogDescription: "Aktuálne hlásenia počasia z Česka na mape.",
    },
    pocasie: {
      title: "Teplota vzduchu v Česku — meteostanice ČHMÚ | SWS",
      description:
        "Teplota vzduchu a vietor z automatických staníc ČHMÚ pre všetkých 76 českých okresov. Obnova každých 30 minút.",
      ogTitle: "Teplota vzduchu v Česku",
      ogDescription: "Merania staníc ČHMÚ podľa okresov — teplota, vietor, nárazy, vlhkosť a tlak.",
    },
    "predpoved-okresy": {
      title: "Predpoveď na 3 dni podľa okresov Česka — modely | SWS",
      description:
        "Vyber český okres a porovnaj predpovedné modely: teplota vzduchu, zrážky, šanca na búrky a vietor na najbližšie 3 dni.",
      ogTitle: "Predpoveď na 3 dni pre každý okres ČR",
      ogDescription:
        "Porovnanie modelov ICON, ICON-D2, ECMWF, GFS, ARPEGE, UKMO a HARMONIE pre 76 okresov Česka.",
    },
    radar: {
      title: "Radar zrážok v Česku — ČHMÚ | SWS",
      description: "Živý radar zrážok a animácia pohybu búrok nad Českom. Dáta ČHMÚ, krok 5 minút.",
      ogTitle: "Radar zrážok v Česku — SWS",
      ogDescription: "Živý radar zrážok nad Českom.",
    },
    vietor: {
      title: "Mapa vetra v Česku — SWS",
      description: "Namerané nárazy vetra na staniciach ČHMÚ nad Českom, obnova každých 30 minút.",
      ogTitle: "Mapa vetra v Česku — SWS",
      ogDescription: "Nárazy vetra zo staníc ČHMÚ nad Českom.",
    },
    zrazky: {
      title: "Mapa zrážok v Česku — SWS",
      description:
        "Kde práve prší v Česku. Radarové zrážky premietnuté do mapy českých okresov a intenzita dažďa.",
      ogTitle: "Mapa zrážok v Česku — SWS",
      ogDescription: "Aktuálne zrážky nad Českom podľa okresov a ich intenzita.",
    },
  },
  AT: {
    blesky: {
      title: "Mapa bleskov v Rakúsku — Severe Weather Slovakia",
      description:
        "Živá mapa bleskových výbojov nad Rakúskom podľa okresov. Búrkové okresy sa zvýraznia pri 5 výbojoch za 15 minút.",
      ogTitle: "Mapa bleskov v Rakúsku — SWS",
      ogDescription: "Živé bleskové výboje nad Rakúskom.",
    },
    hlasenia: {
      title: "Mapa hlásení počasia v Rakúsku — SWS",
      description:
        "Aktuálne hlásenia počasia z Rakúska na mape okresov. Búrky, dážď, vietor či krupobitie nahlásite priamo z mapy.",
      ogTitle: "Mapa hlásení počasia v Rakúsku — SWS",
      ogDescription: "Aktuálne hlásenia počasia z Rakúska na mape.",
    },
    pocasie: {
      title: "Teplota vzduchu v Rakúsku — meteostanice GeoSphere Austria | SWS",
      description:
        "Teplota vzduchu a vietor z automatických staníc GeoSphere Austria pre všetkých 94 rakúskych okresov. Obnova každých 30 minút.",
      ogTitle: "Teplota vzduchu v Rakúsku",
      ogDescription:
        "Merania staníc GeoSphere Austria podľa okresov — teplota, vietor, nárazy, vlhkosť a tlak.",
    },
    "predpoved-okresy": {
      title: "Predpoveď na 3 dni podľa okresov Rakúska — modely | SWS",
      description:
        "Vyber rakúsky okres a porovnaj predpovedné modely: teplota vzduchu, zrážky, šanca na búrky a vietor na najbližšie 3 dni.",
      ogTitle: "Predpoveď na 3 dni pre okresy Rakúska",
      ogDescription:
        "Porovnanie modelov ICON, ICON-D2, ECMWF, GFS, ARPEGE, UKMO a HARMONIE pre 94 okresov Rakúska.",
    },
    radar: {
      title: "Zrážky v Rakúsku — INCA GeoSphere | SWS",
      description:
        "Zrážkové pole INCA v rozlíšení 1 km nad Rakúskom, krok 15 minút. Dáta GeoSphere Austria.",
      ogTitle: "Zrážky v Rakúsku — SWS",
      ogDescription: "Zrážkové pole nad Rakúskom.",
    },
    vietor: {
      title: "Mapa vetra v Rakúsku — SWS",
      description:
        "Namerané nárazy vetra na staniciach GeoSphere Austria nad Rakúskom, obnova každých 30 minút.",
      ogTitle: "Mapa vetra v Rakúsku — SWS",
      ogDescription: "Nárazy vetra zo staníc GeoSphere nad Rakúskom.",
    },
    zrazky: {
      title: "Mapa zrážok v Rakúsku — SWS",
      description:
        "Kde práve prší v Rakúsku. Radarové zrážky premietnuté do mapy rakúskych okresov a intenzita dažďa.",
      ogTitle: "Mapa zrážok v Rakúsku — SWS",
      ogDescription: "Aktuálne zrážky nad Rakúskom podľa okresov a ich intenzita.",
    },
  },
  HU: {
    blesky: {
      title: "Mapa bleskov v Maďarsku — Severe Weather Slovakia",
      description:
        "Živá mapa bleskových výbojov nad Maďarskom podľa okresov. Búrkové okresy sa zvýraznia pri 5 výbojoch za 15 minút.",
      ogTitle: "Mapa bleskov v Maďarsku — SWS",
      ogDescription: "Živé bleskové výboje nad Maďarskom.",
    },
    hlasenia: {
      title: "Mapa hlásení počasia v Maďarsku — SWS",
      description:
        "Aktuálne hlásenia počasia z Maďarska na mape okresov. Búrky, dážď, vietor či krupobitie nahlásite priamo z mapy.",
      ogTitle: "Mapa hlásení počasia v Maďarsku — SWS",
      ogDescription: "Aktuálne hlásenia počasia z Maďarska na mape.",
    },
    pocasie: {
      title: "Teplota vzduchu v Maďarsku — meteostanice HungaroMet | SWS",
      description:
        "Teplota vzduchu a vietor z automatických staníc HungaroMet pre všetkých 20 maďarských žúp. Obnova každých 30 minút.",
      ogTitle: "Teplota vzduchu v Maďarsku",
      ogDescription:
        "Merania staníc HungaroMet podľa okresov — teplota, vietor, nárazy, vlhkosť a tlak.",
    },
    "predpoved-okresy": {
      title: "Predpoveď na 3 dni podľa žúp Maďarska — modely | SWS",
      description:
        "Vyber župu a porovnaj predpovedné modely: teplota vzduchu, zrážky, šanca na búrky a vietor na najbližšie 3 dni.",
      ogTitle: "Predpoveď na 3 dni pre župy Maďarska",
      ogDescription:
        "Porovnanie modelov ICON, ICON-D2, ECMWF, GFS, ARPEGE, UKMO a HARMONIE pre 20 okresov Maďarska.",
    },
    radar: {
      title: "Zrážky v Maďarsku — radar OPERA | SWS",
      description:
        "Európska radarová mozaika OPERA nad Maďarskom, krok 15 minút. Dáta EUMETNET OPERA / MeteoGate.",
      ogTitle: "Zrážky v Maďarsku — SWS",
      ogDescription: "Zrážkové pole nad Maďarskom.",
    },
    vietor: {
      title: "Mapa vetra v Maďarsku — SWS",
      description:
        "Namerané nárazy vetra na staniciach HungaroMet nad Maďarskom, obnova každých 30 minút.",
      ogTitle: "Mapa vetra v Maďarsku — SWS",
      ogDescription: "Nárazy vetra zo staníc HungaroMet nad Maďarskom.",
    },
    zrazky: {
      title: "Mapa zrážok v Maďarsku — SWS",
      description:
        "Kde práve prší v Maďarsku. Radarové zrážky premietnuté do mapy maďarských okresov a intenzita dažďa.",
      ogTitle: "Mapa zrážok v Maďarsku — SWS",
      ogDescription: "Aktuálne zrážky nad Maďarskom podľa okresov a ich intenzita.",
    },
  },
  PL: {
    blesky: {
      title: "Mapa bleskov v Poľsku — Severe Weather Slovakia",
      description:
        "Živá mapa bleskových výbojov nad Poľskom podľa okresov. Búrkové okresy sa zvýraznia pri 5 výbojoch za 15 minút.",
      ogTitle: "Mapa bleskov v Poľsku — SWS",
      ogDescription: "Živé bleskové výboje nad Poľskom.",
    },
    hlasenia: {
      title: "Mapa hlásení počasia v Poľsku — SWS",
      description:
        "Aktuálne hlásenia počasia z Poľska na mape okresov. Búrky, dážď, vietor či krupobitie nahlásite priamo z mapy.",
      ogTitle: "Mapa hlásení počasia v Poľsku — SWS",
      ogDescription: "Aktuálne hlásenia počasia z Poľska na mape.",
    },
    pocasie: {
      title: "Teplota vzduchu v Poľsku — meteostanice IMGW-PIB | SWS",
      description:
        "Teplota vzduchu a vietor z automatických staníc IMGW-PIB pre všetkých 73 poľských regiónov. Obnova raz za hodinu.",
      ogTitle: "Teplota vzduchu v Poľsku",
      ogDescription:
        "Merania staníc IMGW-PIB podľa okresov — teplota, vietor, nárazy, vlhkosť a tlak.",
    },
    "predpoved-okresy": {
      title: "Predpoveď na 3 dni podľa regiónov Poľska — modely | SWS",
      description:
        "Vyber okres a porovnaj predpovedné modely: teplota vzduchu, zrážky, šanca na búrky a vietor na najbližšie 3 dni.",
      ogTitle: "Predpoveď na 3 dni pre regióny Poľska",
      ogDescription:
        "Porovnanie modelov ICON, ICON-D2, ECMWF, GFS, ARPEGE, UKMO a HARMONIE pre 73 okresov Poľska.",
    },
    radar: {
      title: "Zrážky v Poľsku — radar OPERA | SWS",
      description:
        "Európska radarová mozaika OPERA nad Poľskom, krok 15 minút. Dáta EUMETNET OPERA / MeteoGate.",
      ogTitle: "Zrážky v Poľsku — SWS",
      ogDescription: "Zrážkové pole nad Poľskom.",
    },
    vietor: {
      title: "Mapa vetra v Poľsku — SWS",
      description:
        "Namerané nárazy vetra na staniciach IMGW-PIB nad Poľskom, obnova raz za hodinu.",
      ogTitle: "Mapa vetra v Poľsku — SWS",
      ogDescription: "Nárazy vetra zo staníc IMGW-PIB nad Poľskom.",
    },
    zrazky: {
      title: "Mapa zrážok v Poľsku — SWS",
      description:
        "Kde práve prší v Poľsku. Radarové zrážky premietnuté do mapy poľských okresov a intenzita dažďa.",
      ogTitle: "Mapa zrážok v Poľsku — SWS",
      ogDescription: "Aktuálne zrážky nad Poľskom podľa okresov a ich intenzita.",
    },
  },
};

/** Verejná adresa stránky krajiny, napr. https://swsko.sk/cz/radar. */
export function countryPageUrl(country: NeighborCountry, page: CountryPage): string {
  return `https://swsko.sk/${COUNTRY_SLUG[country]}/${page}`;
}

/** Hlavička (meta a canonical) pre stránku krajiny. */
export function countryPageHead(country: NeighborCountry, page: CountryPage) {
  const meta = PAGE_META[country][page];
  const url = countryPageUrl(country, page);
  return {
    meta: [
      { title: meta.title },
      { name: "description", content: meta.description },
      { property: "og:title", content: meta.ogTitle },
      { property: "og:description", content: meta.ogDescription },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

/** Samostatná domovská adresa každej susednej krajiny. */
export function countryHomeHead(country: NeighborCountry) {
  const names = { CZ: "Česko", AT: "Rakúsko", HU: "Maďarsko", PL: "Poľsko" };
  const title = `${names[country]} — počasie, radar a hlásenia | SWS`;
  const description = `Aktuálne počasie, merania staníc, radar a komunitné hlásenia: ${names[country]}.`;
  const url = `https://swsko.sk/${COUNTRY_SLUG[country]}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}
