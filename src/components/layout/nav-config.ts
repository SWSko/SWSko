import { CloudRain, MapPin, Radar, Wind, Zap, type LucideIcon } from "lucide-react";

export type NavItem = { to: string; label: string; desc: string };
export type NavEntry =
  | { kind: "link"; to: string; label: string; activeOn?: string[] }
  | { kind: "group"; label: string; items: NavItem[] };

/** Mapy — najdôležitejšia časť webu, vždy samostatné odkazy (nikdy v rozbaľovačke). */
export const MAP_LINKS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/radar", label: "Radar", icon: Radar },
  { to: "/zrazky", label: "Zrážky", icon: CloudRain },
  { to: "/blesky", label: "Blesky", icon: Zap },
  { to: "/vietor", label: "Vietor", icon: Wind },
  { to: "/hlasenia", label: "Hlásenia", icon: MapPin },
];


/** Päť máp vrátane Radaru — sekundárne prepínače na mapových stránkach. */
export const MAP_TABS_LINKS = MAP_LINKS;

/** Pás máp v hlavičke — všetkých päť máp; zobrazuje sa len mimo mapových stránok. */
export const MAP_BAR_LINKS = MAP_LINKS;

export const MAP_PATHS = MAP_LINKS.map((m) => m.to);
export const MAP_BAR_PATHS = MAP_BAR_LINKS.map((m) => m.to);

export const NAV: NavEntry[] = [
  { kind: "link", to: "/", label: "Domov" },
  {
    kind: "group",
    label: "Počasie SK",
    items: [
      { to: "/pocasie", label: "Aktuálne teploty", desc: "Merania staníc a historické záznamy" },
      { to: "/predpovede", label: "Predpovede", desc: "Aktuálna predpoveď od našich autorov" },
      {
        to: "/predpoved-okresy",
        label: "Predpoveď podľa okresov",
        desc: "3 dni dopredu, porovnanie modelov",
      },
    ],
  },
  {
    kind: "group",
    label: "Počasie CZ",
    items: [
      {
        to: "/cz/pocasie",
        label: "Aktuálne teploty",
        desc: "Stanice ČHMÚ, obnova každých 30 minút",
      },
      {
        to: "/cz/radar",
        label: "Radar zrážok",
        desc: "Radarová mozaika ČHMÚ, krok 5 minút",
      },
      {
        to: "/cz/blesky",
        label: "Mapa bleskov",
        desc: "Živé výboje nad Českom",
      },
      {
        to: "/cz/hlasenia",
        label: "Hlásenia",
        desc: "Aktuálne hlásenia počasia z ČR",
      },
      {
        to: "/cz/predpoved-okresy",
        label: "Predpoveď po okresoch",
        desc: "76 českých okresov, 3 dni dopredu",
      },
    ],
  },
  {
    kind: "group",
    label: "Počasie AT",
    items: [
      {
        to: "/at/pocasie",
        label: "Aktuálne teploty",
        desc: "Stanice GeoSphere, obnova každých 30 minút",
      },
      {
        to: "/at/radar",
        label: "Zrážky INCA",
        desc: "Zrážkové pole 1 km, krok 15 minút",
      },
      {
        to: "/at/blesky",
        label: "Mapa bleskov",
        desc: "Živé výboje nad Rakúskom",
      },
      {
        to: "/at/hlasenia",
        label: "Hlásenia",
        desc: "Aktuálne hlásenia počasia z Rakúska",
      },
      {
        to: "/at/predpoved-okresy",
        label: "Predpoveď po okresoch",
        desc: "94 rakúskych okresov, 3 dni dopredu",
      },
    ],
  },
  { kind: "link", to: "/obloha", label: "Astronómia" },
  { kind: "link", to: "/aktuality", label: "Aktuality" },
  {
    kind: "group",
    label: "Komunita",
    items: [
      { to: "/encyklopedia", label: "SWSkopédia", desc: "Encyklopédia poveternostných javov" },
      { to: "/chat", label: "Živý chat", desc: "Komunikácia naživo, správy miznú po 24 h" },
      { to: "/diskusia", label: "Diskusia", desc: "Fórum používateľov" },
      { to: "/navod", label: "Návod", desc: "Ako web používať naplno" },
      {
        to: "/deti",
        label: "Pre deti",
        desc: "Počasie zrozumiteľne, kvíz a podklady pre školy",
      },
    ],
  },
];

export const linkClass =
  "whitespace-nowrap rounded-md px-2.5 py-2 text-sm font-medium transition-colors hover:bg-accent/40";

export function isLinkActive(entry: Extract<NavEntry, { kind: "link" }>, pathname: string) {
  if (entry.to === "/") return pathname === "/";
  return pathname.startsWith(entry.to) || !!entry.activeOn?.some((p) => pathname.startsWith(p));
}