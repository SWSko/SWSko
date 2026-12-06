import {
  CloudRain,
  MapPin,
  Radar,
  Satellite,
  Thermometer,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { TranslationKey } from "@/i18n";
import { COUNTRIES, countryPath, type CountryCode } from "@/lib/countries";

export type NavItem = { to: string; labelKey: TranslationKey; descKey: TranslationKey };
export type NavEntry =
  | {
      kind: "link";
      to: string;
      labelKey: TranslationKey;
      shortLabelKey?: TranslationKey;
      activeOn?: string[];
    }
  | {
      kind: "group";
      id: string;
      labelKey: TranslationKey;
      shortLabelKey?: TranslationKey;
      items: NavItem[];
    };

export type MapLink = { to: string; labelKey: TranslationKey; icon: LucideIcon };

/** Mapy — najdôležitejšia časť webu, vždy samostatné odkazy (nikdy v rozbaľovačke). */
export const MAP_LINKS: MapLink[] = [
  { to: "/radar", labelKey: "map.radar", icon: Radar },
  { to: "/druzica", labelKey: "map.satellite", icon: Satellite },
  { to: "/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/pocasie", labelKey: "map.temp", icon: Thermometer },
  { to: "/hlasenia", labelKey: "map.reports", icon: MapPin },
];

/** Mapy pre Česko a Rakúsko — radar je zároveň zrážková mapa. */
export const CZ_MAP_LINKS: MapLink[] = [
  { to: "/cz/radar", labelKey: "map.radar", icon: Radar },
  { to: "/cz/druzica", labelKey: "map.satellite", icon: Satellite },
  { to: "/cz/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/cz/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/cz/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/cz/pocasie", labelKey: "map.temp", icon: Thermometer },
  { to: "/cz/hlasenia", labelKey: "map.reports", icon: MapPin },
];

export const AT_MAP_LINKS: MapLink[] = [
  { to: "/at/radar", labelKey: "map.radar", icon: Radar },
  { to: "/at/druzica", labelKey: "map.satellite", icon: Satellite },
  { to: "/at/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/at/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/at/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/at/pocasie", labelKey: "map.temp", icon: Thermometer },
  { to: "/at/hlasenia", labelKey: "map.reports", icon: MapPin },
];

export const PL_MAP_LINKS: MapLink[] = [
  { to: "/pl/radar", labelKey: "map.radar", icon: Radar },
  { to: "/pl/druzica", labelKey: "map.satellite", icon: Satellite },
  { to: "/pl/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/pl/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/pl/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/pl/pocasie", labelKey: "map.temp", icon: Thermometer },
  { to: "/pl/hlasenia", labelKey: "map.reports", icon: MapPin },
];

export const HU_MAP_LINKS: MapLink[] = [
  { to: "/hu/radar", labelKey: "map.radar", icon: Radar },
  { to: "/hu/druzica", labelKey: "map.satellite", icon: Satellite },
  { to: "/hu/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/hu/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/hu/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/hu/pocasie", labelKey: "map.temp", icon: Thermometer },
  { to: "/hu/hlasenia", labelKey: "map.reports", icon: MapPin },
];

/** Prepínač máp pre zvolenú krajinu. */
export function mapLinksFor(country: CountryCode) {
  if (country === "CZ") return CZ_MAP_LINKS;
  if (country === "AT") return AT_MAP_LINKS;
  if (country === "PL") return PL_MAP_LINKS;
  if (country === "HU") return HU_MAP_LINKS;
  return MAP_LINKS;
}

/** Mapy vrátane Radaru — sekundárne prepínače na mapových stránkach. */
export const MAP_TABS_LINKS = MAP_LINKS;

/** Pás máp v hlavičke — všetky mapy; zobrazuje sa len mimo mapových stránok. */
export const MAP_BAR_LINKS = MAP_LINKS;

export const MAP_PATHS = [
  ...MAP_LINKS,
  ...CZ_MAP_LINKS,
  ...AT_MAP_LINKS,
  ...PL_MAP_LINKS,
  ...HU_MAP_LINKS,
].map((m) => m.to);
export const MAP_BAR_PATHS = MAP_BAR_LINKS.map((m) => m.to);

/** Popisy pre položky menu podľa krajiny — texty už existujú v slovníku. */
const DESC: Record<
  CountryCode,
  {
    temps: TranslationKey;
    radar: TranslationKey;
    precip: TranslationKey;
    lightning: TranslationKey;
    wind: TranslationKey;
    reports: TranslationKey;
    districts: TranslationKey;
  }
> = {
  SK: {
    temps: "nav.temps.desc",
    radar: "nav.sk.radar.desc",
    precip: "nav.sk.precip.desc",
    lightning: "nav.sk.lightning.desc",
    wind: "nav.sk.wind.desc",
    reports: "nav.sk.reports.desc",
    districts: "nav.districts.desc",
  },
  CZ: {
    temps: "nav.cz.temps.desc",
    radar: "nav.cz.radar.desc",
    precip: "nav.cz.precip.desc",
    lightning: "nav.cz.lightning.desc",
    wind: "nav.cz.wind.desc",
    reports: "nav.cz.reports.desc",
    districts: "nav.cz.districts.desc",
  },
  AT: {
    temps: "nav.at.temps.desc",
    radar: "nav.at.radar.desc",
    precip: "nav.at.precip.desc",
    lightning: "nav.at.lightning.desc",
    wind: "nav.at.wind.desc",
    reports: "nav.at.reports.desc",
    districts: "nav.at.districts.desc",
  },
  PL: {
    temps: "nav.pl.temps.desc",
    radar: "nav.pl.radar.desc",
    precip: "nav.pl.precip.desc",
    lightning: "nav.pl.lightning.desc",
    wind: "nav.pl.wind.desc",
    reports: "nav.pl.reports.desc",
    districts: "nav.pl.districts.desc",
  },
  HU: {
    temps: "nav.hu.temps.desc",
    radar: "nav.hu.radar.desc",
    precip: "nav.hu.precip.desc",
    lightning: "nav.hu.lightning.desc",
    wind: "nav.hu.wind.desc",
    reports: "nav.hu.reports.desc",
    districts: "nav.hu.districts.desc",
  },
};

/** Spoločné menu — položky vedú do práve zvolenej krajiny. */
export function navFor(country: CountryCode): NavEntry[] {
  const d = DESC[country];
  const p = (path: string) => countryPath(country, path);
  const maps = mapLinksFor(country);
  const mapDesc: Record<string, TranslationKey> = {
    "map.radar": d.radar,
    "map.precip": d.precip,
    "map.lightning": d.lightning,
    "map.wind": d.wind,
    "map.reports": d.reports,
    "map.temp": d.temps,
    "map.satellite": "nav.satellite.desc",
  };

  return [
    { kind: "link", to: "/", labelKey: "nav.home" },
    {
      kind: "group",
      id: "weather",
      labelKey: "nav.weather",
      items: [
        { to: p("/pocasie"), labelKey: "nav.temps", descKey: d.temps },
        ...(country === "SK"
          ? [
              {
                to: "/predpovede",
                labelKey: "nav.forecasts" as TranslationKey,
                descKey: "nav.forecasts.desc" as TranslationKey,
              },
            ]
          : []),
        { to: p("/predpoved-okresy"), labelKey: "nav.districts", descKey: d.districts },
        ...(country === "SK"
          ? [{ to: "/snehova-pokryvka", labelKey: "nav.snow" as TranslationKey, descKey: "nav.snow.desc" as TranslationKey }]
          : []),
      ],
    },
    {
      kind: "group",
      id: "maps",
      labelKey: "nav.maps",
      items: maps.map((m) => ({
        to: m.to,
        labelKey: m.labelKey,
        descKey: mapDesc[m.labelKey] ?? d.radar,
      })),
    },
    {
      kind: "group",
      id: "enthusiasts",
      labelKey: "nav.enthusiasts",
      items: [
        { to: "/vyskove-mapy", labelKey: "nav.upperMaps", descKey: "nav.upperMaps.desc" },
        { to: "/radar-europa", labelKey: "nav.euroRadar", descKey: "nav.pl.radar.desc" },
        { to: "/sk-a-okolie", labelKey: "nav.skAround", descKey: "nav.skAround.short" },
      ],
    },
    { kind: "link", to: "/obloha", labelKey: "nav.astronomy" },
    { kind: "link", to: "/aktuality", labelKey: "nav.news" },
    {
      kind: "group",
      id: "komunita",
      labelKey: "nav.community",
      items: [
        { to: "/encyklopedia", labelKey: "nav.encyclopedia", descKey: "nav.encyclopedia.desc" },
        { to: "/diskusia", labelKey: "nav.forum", descKey: "nav.forum.desc" },
        { to: "/navod", labelKey: "nav.guide", descKey: "nav.guide.desc" },
        { to: "/deti", labelKey: "nav.kids", descKey: "nav.kids.desc" },
      ],
    },
  ];
}

/** Cesty, ktoré existujú vo všetkých krajinách — použité pri prepínaní krajiny. */
export const SHARED_PATHS = [
  "/druzica",
  "/pocasie",
  "/predpoved-okresy",
  "/radar",
  "/zrazky",
  "/blesky",
  "/vietor",
  "/hlasenia",
];

/** Ekvivalent aktuálnej stránky v inej krajine. */
export function equivalentPath(pathname: string, from: CountryCode, to: CountryCode): string {
  const prefix = COUNTRIES[from].prefix;
  const base = prefix && pathname.startsWith(prefix) ? pathname.slice(prefix.length) || "/" : pathname;
  if (SHARED_PATHS.includes(base)) return countryPath(to, base);
  // Krajiny nemajú vlastnú úvodnú stránku — spoločná domovská obrazovka s prepínačom.
  return "/";
}

export const linkClass =
  "min-w-0 truncate whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium transition-colors hover:bg-accent/40 lg:px-2.5 lg:text-sm";

export function isLinkActive(entry: Extract<NavEntry, { kind: "link" }>, pathname: string) {
  if (entry.to === "/") return pathname === "/";
  return pathname.startsWith(entry.to) || !!entry.activeOn?.some((p) => pathname.startsWith(p));
}
