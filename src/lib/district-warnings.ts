/**
 * Vlastné upozornenia SWS po okresoch (klientsky bezpečný modul).
 * Admin vyberie jav, klikaním označí okresy stupňom 1–3 a mapu zverejní na úvode.
 */

export type WarningJav = "burky" | "dazd" | "sneh" | "vietor";

export type WarningLevel = 1 | 2 | 3;

export type JavConfig = {
  label: string;
  /** Jednotka, v ktorej admin zadáva hodnoty stupňov (pri búrkach bez jednotky). */
  unit: string;
  /** Pevné názvy stupňov; ak chýbajú, admin si ich píše sám (mm, cm, km/h). */
  fixedLabels?: [string, string, string];
  /** Predvyplnené hodnoty pre nový jav. */
  defaultLabels: [string, string, string];
};

/** Farby stupňov sú spoločné pre všetky javy, aby sa mapa čítala rovnako. */
export const LEVEL_COLORS: Record<WarningLevel, string> = {
  1: "#FACC15",
  2: "#F97316",
  3: "#DC2626",
};

/**
 * Stupnica búrok: DOČASNÁ, kým nepríde náhľad búrkových máp SWS.
 * Pri úprave stačí zmeniť fixedLabels (a prípadne LEVEL_COLORS).
 */
export const JAVS: Record<WarningJav, JavConfig> = {
  burky: {
    label: "Búrky",
    unit: "",
    fixedLabels: ["Búrky", "Silné búrky", "Extrémne búrky"],
    defaultLabels: ["Búrky", "Silné búrky", "Extrémne búrky"],
  },
  dazd: { label: "Dážď", unit: "mm", defaultLabels: ["20–30 mm", "30–50 mm", "nad 50 mm"] },
  sneh: { label: "Sneh", unit: "cm", defaultLabels: ["5–10 cm", "10–20 cm", "nad 20 cm"] },
  vietor: { label: "Vietor", unit: "km/h", defaultLabels: ["65–90 km/h", "90–110 km/h", "nad 110 km/h"] },
};

export const JAV_ORDER: WarningJav[] = ["burky", "dazd", "sneh", "vietor"];

export type WarningLayer = {
  /** Popis stupňov 1–3 (napr. „20–30 mm"). */
  labels: [string, string, string];
  /** Okres (názov z sk-districts.geojson) → stupeň. */
  districts: Record<string, WarningLevel>;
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
export function levelLabels(jav: WarningJav, layer?: WarningLayer): [string, string, string] {
  return JAVS[jav].fixedLabels ?? layer?.labels ?? JAVS[jav].defaultLabels;
}

/** Javy, ktoré majú označený aspoň jeden okres. */
export function activeJavs(w: DistrictWarnings): WarningJav[] {
  return JAV_ORDER.filter((j) => Object.keys(w.layers[j]?.districts ?? {}).length > 0);
}
