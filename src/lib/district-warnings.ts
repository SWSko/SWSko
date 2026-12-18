/**
 * Vlastné upozornenia SWS po okresoch (klientsky bezpečný modul).
 * Admin vyberie jav, klikaním označí okresy stupňom a mapu zverejní na úvode.
 */

export type WarningJav = "burky" | "dazd" | "sneh" | "vietor" | "mrznuci_dazd" | "poladovica";

/** Číslo stupňa 1…MAX_LEVELS (pri búrkach 1–3 = pravdepodobnosť). */
export type WarningLevel = number;
export type StormLevel = 1 | 2 | 3;

export const MAX_LEVELS = 7;

export type JavConfig = {
  label: string;
  /** Jednotka hodnôt stupňov (pri búrkach bez jednotky). */
  unit: string;
  /** Búrky majú pevnú stupnicu z búrkových máp, ostatné si admin upravuje. */
  fixed?: boolean;
  defaultLabels: string[];
  defaultColors: string[];
};

/**
 * Búrky podľa búrkových máp SWS majú dve zložky:
 * výplň okresu = pravdepodobnosť výskytu, okraj okresu = intenzita búrok.
 */
export const STORM_PROB_COLORS = ["#4FD1E8", "#2B35C9", "#6B1785"];

export const STORM_INTENSITY: Record<
  StormLevel,
  { label: string; outline: string | null; desc: string }
> = {
  1: {
    label: "Nevýrazné",
    outline: null,
    desc: "prechodne silnejšie zrážky, mierne zosilnenie vetra a krúpy do 2 cm",
  },
  2: {
    label: "Silné",
    outline: "#F7811E",
    desc: "intenzívnejšie zrážky, výraznejšie zosilnenie vetra a krúpy do 2 cm až 5 cm",
  },
  3: {
    label: "Intenzívne",
    outline: "#E8141B",
    desc: "výdatné zrážky, výrazné nárazy vetra a krúpy s priemerom aj viac ako 5 cm",
  },
};

export const STORM_DISCLAIMER =
  "Predpovedaná mapa vydaná združením Severe Weather Slovakia. Toto nie je oficiálne varovanie. Oficiálne výstrahy nájdete na webovej stránke SHMÚ.";

const WARN_COLORS = ["#FACC15", "#F97316", "#DC2626"];

export const JAVS: Record<WarningJav, JavConfig> = {
  burky: {
    label: "Búrky",
    unit: "",
    fixed: true,
    defaultLabels: ["Nízka", "Stredná", "Vysoká"],
    defaultColors: STORM_PROB_COLORS,
  },
  // Rovnaká stupnica ako na mapách predpovede a nameraných zrážok SWS.
  dazd: {
    label: "Dážď",
    unit: "mm",
    defaultLabels: [
      "0–5 mm",
      "5–10 mm",
      "10–30 mm",
      "30–50 mm",
      "50–75 mm",
      "75–100 mm",
      "nad 100 mm",
    ],
    defaultColors: ["#2E5A1C", "#22E61E", "#3FF0F0", "#1A1AE6", "#F01EF0", "#F01414", "#6E0A0A"],
  },
  sneh: {
    label: "Sneh",
    unit: "cm",
    defaultLabels: ["5–10 cm", "10–20 cm", "nad 20 cm"],
    defaultColors: WARN_COLORS,
  },
  vietor: {
    label: "Vietor",
    unit: "km/h",
    defaultLabels: ["65–90 km/h", "90–110 km/h", "nad 110 km/h"],
    defaultColors: WARN_COLORS,
  },
  // Stupne sú slovné (bez jednotky), admin si ich môže prepísať.
  mrznuci_dazd: {
    label: "Mrznúci dážď",
    unit: "",
    defaultLabels: ["Slabý / mrholenie", "Mierny", "Výdatný"],
    defaultColors: WARN_COLORS,
  },
  poladovica: {
    label: "Poľadovica",
    unit: "",
    defaultLabels: ["Ojedinelá", "Miestami", "Rozsiahla"],
    defaultColors: WARN_COLORS,
  },
};

export const JAV_ORDER: WarningJav[] = [
  "burky",
  "dazd",
  "sneh",
  "vietor",
  "mrznuci_dazd",
  "poladovica",
];

export type WarningLayer = {
  /** Popisy stupňov (napr. „20–30 mm"), dĺžka = počet stupňov. */
  labels: string[];
  /** Farby stupňov (#rrggbb); ak chýbajú, použijú sa predvolené. */
  colors?: string[];
  /** Okres (názov z sk-districts.geojson) → stupeň. */
  districts: Record<string, WarningLevel>;
  /** Len búrky: okres → intenzita (1 nevýrazné, 2 silné, 3 intenzívne). */
  intensity?: Record<string, StormLevel>;
  /** Poznámka k okresu, napr. „na horách" (ako SHMÚ „vietor na horách"). */
  notes?: Record<string, string>;
};

export type DistrictWarnings = {
  published: boolean;
  valid_from: string | null;
  valid_to: string | null;
  note: string;
  updated_at: string | null;
  layers: Partial<Record<WarningJav, WarningLayer>>;
};

export const EMPTY_DISTRICT_WARNINGS: DistrictWarnings = {
  published: false,
  valid_from: null,
  valid_to: null,
  note: "",
  updated_at: null,
  layers: {},
};

/** Popisy stupňov pre jav: pevné (búrky) alebo admina. */
export function levelLabels(jav: WarningJav, layer?: WarningLayer): string[] {
  const cfg = JAVS[jav];
  if (cfg.fixed) return cfg.defaultLabels;
  return layer?.labels?.length ? layer.labels : cfg.defaultLabels;
}

/** Farby stupňov pre jav: pevné (búrky) alebo admina, chýbajúce doplní predvolenými. */
export function levelColors(jav: WarningJav, layer?: WarningLayer): string[] {
  const cfg = JAVS[jav];
  if (cfg.fixed) return cfg.defaultColors;
  const n = levelLabels(jav, layer).length;
  // Uloženia spred vlastných farieb mali 3 stupne v žltej, oranžovej a červenej.
  const fallback =
    layer && !layer.colors && layer.labels?.length === 3 ? WARN_COLORS : cfg.defaultColors;
  return Array.from({ length: n }, (_, i) => layer?.colors?.[i] ?? fallback[i] ?? "#94A3B8");
}

/** Javy, ktoré majú označený aspoň jeden okres. */
export function activeJavs(w: DistrictWarnings): WarningJav[] {
  return JAV_ORDER.filter((j) => Object.keys(w.layers[j]?.districts ?? {}).length > 0);
}
