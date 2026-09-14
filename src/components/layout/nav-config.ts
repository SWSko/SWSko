import { CloudRain, MapPin, Radar, Wind, Zap, type LucideIcon } from "lucide-react";
import type { TranslationKey } from "@/i18n";
import type { CountryCode } from "@/lib/countries";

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
  { to: "/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/hlasenia", labelKey: "map.reports", icon: MapPin },
];

/** Mapy pre Česko a Rakúsko — radar je zároveň zrážková mapa. */
export const CZ_MAP_LINKS: MapLink[] = [
  { to: "/cz/radar", labelKey: "map.radar", icon: Radar },
  { to: "/cz/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/cz/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/cz/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/cz/hlasenia", labelKey: "map.reports", icon: MapPin },
];

export const AT_MAP_LINKS: MapLink[] = [
  { to: "/at/radar", labelKey: "map.radar", icon: Radar },
  { to: "/at/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/at/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/at/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/at/hlasenia", labelKey: "map.reports", icon: MapPin },
];

export const PL_MAP_LINKS: MapLink[] = [
  { to: "/pl/radar", labelKey: "map.radar", icon: Radar },
  { to: "/pl/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/pl/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/pl/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/pl/hlasenia", labelKey: "map.reports", icon: MapPin },
];

export const HU_MAP_LINKS: MapLink[] = [
  { to: "/hu/radar", labelKey: "map.radar", icon: Radar },
  { to: "/hu/zrazky", labelKey: "map.precip", icon: CloudRain },
  { to: "/hu/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/hu/vietor", labelKey: "map.wind", icon: Wind },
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

/** Päť máp vrátane Radaru — sekundárne prepínače na mapových stránkach. */
export const MAP_TABS_LINKS = MAP_LINKS;

/** Pás máp v hlavičke — všetkých päť máp; zobrazuje sa len mimo mapových stránok. */
export const MAP_BAR_LINKS = MAP_LINKS;

export const MAP_PATHS = [
  ...MAP_LINKS,
  ...CZ_MAP_LINKS,
  ...AT_MAP_LINKS,
  ...PL_MAP_LINKS,
  ...HU_MAP_LINKS,
].map((m) => m.to);
export const MAP_BAR_PATHS = MAP_BAR_LINKS.map((m) => m.to);

export const NAV: NavEntry[] = [
  { kind: "link", to: "/", labelKey: "nav.home" },
  {
    kind: "link",
    to: "/sk-a-okolie",
    labelKey: "nav.skAround",
    shortLabelKey: "nav.skAround.short",
  },

  {
    kind: "group",
    id: "sk",
    labelKey: "nav.weatherSK",
    shortLabelKey: "nav.weatherSK",
    items: [
      { to: "/pocasie", labelKey: "nav.temps", descKey: "nav.temps.desc" },
      { to: "/predpovede", labelKey: "nav.forecasts", descKey: "nav.forecasts.desc" },
      { to: "/predpoved-okresy", labelKey: "nav.districts", descKey: "nav.districts.desc" },
    ],
  },
  {
    kind: "group",
    id: "cz",
    labelKey: "nav.weatherCZ",
    items: [
      { to: "/cz/pocasie", labelKey: "nav.temps", descKey: "nav.cz.temps.desc" },
      { to: "/cz/radar", labelKey: "nav.cz.radar", descKey: "nav.cz.radar.desc" },
      { to: "/cz/zrazky", labelKey: "nav.cz.precip", descKey: "nav.cz.precip.desc" },
      { to: "/cz/blesky", labelKey: "nav.cz.lightning", descKey: "nav.cz.lightning.desc" },
      { to: "/cz/vietor", labelKey: "nav.cz.wind", descKey: "nav.cz.wind.desc" },
      { to: "/cz/hlasenia", labelKey: "map.reports", descKey: "nav.cz.reports.desc" },
      {
        to: "/cz/predpoved-okresy",
        labelKey: "nav.cz.districts",
        descKey: "nav.cz.districts.desc",
      },
    ],
  },
  {
    kind: "group",
    id: "at",
    labelKey: "nav.weatherAT",
    items: [
      { to: "/at/pocasie", labelKey: "nav.temps", descKey: "nav.at.temps.desc" },
      { to: "/at/radar", labelKey: "nav.at.radar", descKey: "nav.at.radar.desc" },
      { to: "/at/zrazky", labelKey: "nav.at.precip", descKey: "nav.at.precip.desc" },
      { to: "/at/blesky", labelKey: "nav.at.lightning", descKey: "nav.at.lightning.desc" },
      { to: "/at/vietor", labelKey: "nav.at.wind", descKey: "nav.at.wind.desc" },
      { to: "/at/hlasenia", labelKey: "map.reports", descKey: "nav.at.reports.desc" },
      {
        to: "/at/predpoved-okresy",
        labelKey: "nav.at.districts",
        descKey: "nav.at.districts.desc",
      },
    ],
  },
  {
    kind: "group",
    id: "pl",
    labelKey: "nav.weatherPL",
    items: [
      { to: "/pl/pocasie", labelKey: "nav.temps", descKey: "nav.pl.temps.desc" },
      { to: "/pl/radar", labelKey: "nav.pl.radar", descKey: "nav.pl.radar.desc" },
      { to: "/pl/zrazky", labelKey: "nav.pl.precip", descKey: "nav.pl.precip.desc" },
      { to: "/pl/blesky", labelKey: "nav.pl.lightning", descKey: "nav.pl.lightning.desc" },
      { to: "/pl/vietor", labelKey: "nav.pl.wind", descKey: "nav.pl.wind.desc" },
      { to: "/pl/hlasenia", labelKey: "map.reports", descKey: "nav.pl.reports.desc" },
      {
        to: "/pl/predpoved-okresy",
        labelKey: "nav.pl.districts",
        descKey: "nav.pl.districts.desc",
      },
    ],
  },
  {
    kind: "group",
    id: "hu",
    labelKey: "nav.weatherHU",
    items: [
      { to: "/hu/pocasie", labelKey: "nav.temps", descKey: "nav.hu.temps.desc" },
      { to: "/hu/radar", labelKey: "nav.hu.radar", descKey: "nav.hu.radar.desc" },
      { to: "/hu/zrazky", labelKey: "nav.hu.precip", descKey: "nav.hu.precip.desc" },
      { to: "/hu/blesky", labelKey: "nav.hu.lightning", descKey: "nav.hu.lightning.desc" },
      { to: "/hu/vietor", labelKey: "nav.hu.wind", descKey: "nav.hu.wind.desc" },
      { to: "/hu/hlasenia", labelKey: "map.reports", descKey: "nav.hu.reports.desc" },
      {
        to: "/hu/predpoved-okresy",
        labelKey: "nav.hu.districts",
        descKey: "nav.hu.districts.desc",
      },
    ],
  },
  { kind: "link", to: "/radar-europa", labelKey: "nav.euroRadar" },
  { kind: "link", to: "/obloha", labelKey: "nav.astronomy" },
  { kind: "link", to: "/aktuality", labelKey: "nav.news" },
  {
    kind: "group",
    id: "komunita",
    labelKey: "nav.community",
    items: [
      { to: "/encyklopedia", labelKey: "nav.encyclopedia", descKey: "nav.encyclopedia.desc" },
      { to: "/chat", labelKey: "nav.chat", descKey: "nav.chat.desc" },
      { to: "/diskusia", labelKey: "nav.forum", descKey: "nav.forum.desc" },
      { to: "/navod", labelKey: "nav.guide", descKey: "nav.guide.desc" },
      { to: "/deti", labelKey: "nav.kids", descKey: "nav.kids.desc" },
    ],
  },
];

export const linkClass =
  "min-w-0 truncate whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium transition-colors hover:bg-accent/40 lg:px-2.5 lg:text-sm";

export function isLinkActive(entry: Extract<NavEntry, { kind: "link" }>, pathname: string) {
  if (entry.to === "/") return pathname === "/";
  return pathname.startsWith(entry.to) || !!entry.activeOn?.some((p) => pathname.startsWith(p));
}
