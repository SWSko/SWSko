/** Mapy modelu ALADIN 2,3 km (ČHMÚ) – vrstvy pripravuje scripts/aladin/process.py. */

export type AladinLegendItem = { v: number; c: string; t?: string };
export type AladinLayer = {
  label: string;
  unit: string;
  kind: "classes" | "categories";
  hours: number[];
  legend: AladinLegendItem[];
  /** vrstva z iného manifestu (admin): vlastný priečinok a beh */
  path?: string;
  run?: string;
  /** čas vygenerovania manifestu tejto vrstvy (verzia obrázkov) */
  generated?: string;
  /** výrez vrstvy, ak sa líši od hlavného manifestu (admin: väčšia plocha) */
  bounds?: [[number, number], [number, number]];
  /** "bar" = súvislá pásová stupnica s číslami na hraniciach */
  style?: "bar";
  /** krajné hodnoty pásovej stupnice */
  range?: [number, number];
  /** doplnok k názvu stupnice */
  note?: string;
  /** krok popisov pásovej stupnice (napr. 5 = každých 5 °C) */
  tick?: number;
  /** k obrázku patrí mriežka vektorov strihu (`NNN_v.png`) na kreslenie barbov */
  vectors?: boolean;
};
export type AladinManifest = {
  run_id: string;
  run: string;
  generated: string;
  bounds: [[number, number], [number, number]];
  path: string;
  layers: Record<string, AladinLayer>;
};

/** Poradie a krátke názvy prepínačov. */
export const ALADIN_LAYERS: Array<{ id: string; short: string }> = [
  { id: "radar", short: "Simulovaný radar" },
  { id: "zrazky", short: "Zrážky 1 h" },
  { id: "zrazky_sum", short: "Zrážky súčet" },
  { id: "typ", short: "Typ zrážok" },
  { id: "cape", short: "CAPE" },
  { id: "naraz", short: "Nárazy vetra" },
  { id: "t2m", short: "Teplota 2 m" },
  { id: "sneh_novy", short: "Nový sneh" },
  { id: "sneh", short: "Snehová pokrývka" },
  { id: "oblacnost", short: "Oblačnosť" },
];

/** Model, z ktorého sú mapy (popisy, atribúcia, názov súboru pri stiahnutí). */
export type MapModelInfo = {
  id: string;
  name: string;
  credit: string;
  attribution: string;
};
export const ALADIN_MODEL_INFO: MapModelInfo = {
  id: "aladin",
  name: "ALADIN 2,3 km",
  credit: "ČHMÚ",
  attribution:
    'Model ALADIN © <a href="https://opendata.chmi.cz" target="_blank" rel="noopener noreferrer">ČHMÚ</a>',
};
export const ICON_EU_MODEL_INFO: MapModelInfo = {
  id: "icon-eu",
  name: "ICON-EU 6,5 km",
  credit: "DWD",
  attribution:
    'Model ICON-EU © <a href="https://opendata.dwd.de" target="_blank" rel="noopener noreferrer">DWD</a>',
};

/** ICON-EU (scripts/icon) – rovnaké vrstvy ako ALADIN, len bez simulovaného radaru. */
export const ICON_EU_LAYERS = ALADIN_LAYERS.filter((l) => l.id !== "radar");

/** Výškové polia ALADIN – len admin (scripts/aladin/upper.py, manifest aladin-upper/latest.json). */
export const ALADIN_UPPER_LAYERS: Array<{ id: string; short: string }> = [
  { id: "t850", short: "T 850 hPa" },
  { id: "z850", short: "Geopotenciál 850" },
  { id: "izoterma0", short: "Nulová izoterma" },
  { id: "strih01", short: "Strih 0–1 km" },
  { id: "strih03", short: "Strih 0–3 km" },
  { id: "strih06", short: "Strih 0–6 km" },
  { id: "li", short: "Lifted index" },
  { id: "si", short: "Showalter" },
  { id: "wmaxshear", short: "WMAXSHEAR" },
  { id: "t2m_iso", short: "T 2 m (izotermy)" },
  { id: "td2m", short: "Rosný bod 2 m" },
  { id: "gradient01", short: "Gradient 0–1 km" },
  { id: "gradient03", short: "Gradient 0–3 km" },
  { id: "gradient26", short: "Gradient 2–6 km" },
  { id: "sbcape", short: "SBCAPE" },
  { id: "sbcin", short: "SBCIN" },
  { id: "mlcape", short: "MLCAPE" },
  { id: "mlcin", short: "MLCIN" },
  { id: "mucape", short: "MUCAPE" },
  { id: "mucin", short: "MUCIN" },
  { id: "ecape", short: "ECAPE" },
  { id: "dcape", short: "DCAPE" },
  { id: "mucape_strih", short: "MUCAPE + strih 0–6" },
];

/** Verejný priečinok v Supabase Storage (bucket „aladin“). */
export function aladinBase(): string {
  if (import.meta.env.DEV && typeof window !== "undefined") {
    const dev = new URLSearchParams(window.location.search).get("aladin");
    if (dev) return dev.replace(/\/$/, "");
  }
  const url =
    import.meta.env.VITE_SUPABASE_URL ||
    (typeof process !== "undefined" ? process.env.SUPABASE_URL : undefined);
  return `${url}/storage/v1/object/public/aladin`;
}

// ?v= = čas vygenerovania: pri prepočte toho istého behu sa obrázky prepíšu na rovnakej ceste
// a majú cache 7 dní – nová verzia v adrese zabráni zobrazeniu starého obrázka z cache prehliadača
export const aladinFrameUrl = (base: string, m: AladinManifest, layer: string, fh: number) =>
  `${base}/${m.layers[layer]?.path ?? m.path}/${layer}/${String(fh).padStart(3, "0")}.png?v=${encodeURIComponent(
    m.layers[layer]?.generated ?? m.generated ?? m.run_id,
  )}`;

/** Mriežka vektorov strihu k obrázku vrstvy (R, G = 128 + 2 × zložka v m/s). */
export const aladinVectorUrl = (base: string, m: AladinManifest, layer: string, fh: number) =>
  aladinFrameUrl(base, m, layer, fh).replace(/\.png\?/, "_v.png?");

/** Hodina z `hours` najbližšia k želanej (pri prepnutí vrstvy ostane podobný čas). */
export function nearestHour(hours: number[], want: number): number {
  let best = hours[0] ?? 0;
  for (const h of hours) if (Math.abs(h - want) < Math.abs(best - want)) best = h;
  return best;
}

export function validTime(m: AladinManifest, fh: number, layer?: string): Date {
  const run = (layer && m.layers[layer]?.run) || m.run;
  return new Date(new Date(run).getTime() + fh * 3_600_000);
}

/** Pridá vrstvy z ďalšieho manifestu (napr. výškové polia) – každá si nesie svoj priečinok a beh. */
export function mergeManifests(m: AladinManifest, extra: AladinManifest | null): AladinManifest {
  if (!extra) return m;
  const layers = { ...m.layers };
  for (const [id, l] of Object.entries(extra.layers))
    layers[id] = {
      ...l,
      path: extra.path,
      run: extra.run,
      generated: extra.generated,
      bounds: extra.bounds,
    };
  return { ...m, layers };
}
