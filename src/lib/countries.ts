/** Podporované krajiny webu. Slovensko je predvolené, Česko pribudlo ako druhé. */
export type CountryCode = "SK" | "CZ" | "AT" | "PL" | "HU";

export const DEFAULT_COUNTRY: CountryCode = "SK";

export type CountryConfig = {
  code: CountryCode;
  /** Krátky názov pre prepínač */
  short: string;
  /** Plný názov v slovenčine */
  name: string;
  /** Predpona ciest ("" pre SK, "/cz" pre Česko) */
  prefix: string;
  /** Ako sa volá administratívna jednotka */
  districtLabel: string;
  /** Zdroj meteorologických dát (do pätičky a atribúcie) */
  dataSource: string;
};

export const COUNTRIES: Record<CountryCode, CountryConfig> = {
  SK: {
    code: "SK",
    short: "SK",
    name: "Slovensko",
    prefix: "",
    districtLabel: "okres",
    dataSource: "SHMÚ",
  },
  CZ: {
    code: "CZ",
    short: "CZ",
    name: "Česko",
    prefix: "/cz",
    districtLabel: "okres",
    dataSource: "ČHMÚ",
  },
  AT: {
    code: "AT",
    short: "AT",
    name: "Rakúsko",
    prefix: "/at",
    districtLabel: "okres",
    dataSource: "GeoSphere Austria",
  },
  PL: {
    code: "PL",
    short: "PL",
    name: "Poľsko",
    prefix: "/pl",
    districtLabel: "región",
    dataSource: "IMGW",
  },
  HU: {
    code: "HU",
    short: "HU",
    name: "Maďarsko",
    prefix: "/hu",
    districtLabel: "župa",
    dataSource: "HungaroMet",
  },
};

export const COUNTRY_LIST = Object.values(COUNTRIES);

export function isCountryCode(value: unknown): value is CountryCode {
  return value === "SK" || value === "CZ" || value === "AT" || value === "PL" || value === "HU";
}

export function parseCountry(value: unknown): CountryCode {
  return isCountryCode(value) ? value : DEFAULT_COUNTRY;
}

/** Cesta pre danú krajinu, napr. path("CZ", "/radar") → "/cz/radar". */
export function countryPath(country: CountryCode, path: string): string {
  const prefix = COUNTRIES[country].prefix;
  if (path === "/") return prefix || "/";
  return `${prefix}${path}`;
}

/** Z aktuálnej cesty zistí, v ktorej krajine používateľ je. */
export function countryFromPath(pathname: string): CountryCode {
  if (pathname === "/cz" || pathname.startsWith("/cz/")) return "CZ";
  if (pathname === "/at" || pathname.startsWith("/at/")) return "AT";
  if (pathname === "/pl" || pathname.startsWith("/pl/")) return "PL";
  if (pathname === "/hu" || pathname.startsWith("/hu/")) return "HU";
  return "SK";
}
