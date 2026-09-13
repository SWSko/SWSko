import { MapPin, Radar, Thermometer, Wind, Zap, type LucideIcon } from "lucide-react";
import type { TranslationKey } from "@/i18n";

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
  { to: "/teploty", labelKey: "map.layer.temps", icon: Thermometer },
  { to: "/blesky", labelKey: "map.lightning", icon: Zap },
  { to: "/vietor", labelKey: "map.wind", icon: Wind },
  { to: "/hlasenia", labelKey: "map.reports", icon: MapPin },
];

/** Prepínač máp — oblasť sa volí priamo na mapovej stránke. */
export function mapLinksFor(_country?: "SK" | "CZ" | "AT") {
  return MAP_LINKS;
}

/** Päť máp vrátane Radaru — sekundárne prepínače na mapových stránkach. */
export const MAP_TABS_LINKS = MAP_LINKS;

/** Pás máp v hlavičke — všetkých päť máp; zobrazuje sa len mimo mapových stránok. */
export const MAP_BAR_LINKS = MAP_LINKS;

export const MAP_PATHS = MAP_LINKS.map((m) => m.to);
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
      { to: "/teploty", labelKey: "map.layer.temps", descKey: "nav.temps.desc" },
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
      { to: "/at/hlasenia", labelKey: "map.reports", descKey: "nav.at.reports.desc" },
      {
        to: "/at/predpoved-okresy",
        labelKey: "nav.at.districts",
        descKey: "nav.at.districts.desc",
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
