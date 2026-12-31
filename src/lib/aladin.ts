import { withGustMax } from "@/lib/gust-max";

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
  { id: "t2m", short: "Teplota vzduchu" },
  { id: "oblacnost", short: "Oblačnosť" },
  { id: "zrazky", short: "Zrážky 1 h" },
  { id: "typ", short: "Typ zrážok" },
  { id: "zrazky_sum", short: "Úhrn zrážok" },
  { id: "sneh_novy", short: "Nový sneh" },
  { id: "sneh", short: "Výška snehu" },
  // z manifestu výškových polí (po 3 h); kde model vrstvu nemá, prepínač sa neukáže
  { id: "vietor10", short: "Smer vetra" },
  { id: "naraz", short: "Nárazy vetra" },
  { id: "cape", short: "CAPE" },
  { id: "radar", short: "Simulovaný radar" },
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

/** ICON-EU navyše – len admin (scripts/icon/extra.py, v manifeste icon-eu/latest.json). */
export const ICON_EU_EXTRA_LAYERS: Array<{ id: string; short: string }> = [
  { id: "vietor10", short: "Prízemný vietor" },
  { id: "pmsl", short: "Tlak (izobary)" },
  { id: "snowlmt", short: "Hranica sneženia" },
  { id: "hzerocl", short: "Nulová izoterma" },
  { id: "t_g", short: "Teplota povrchu" },
  { id: "clcl", short: "Nízka oblačnosť" },
  { id: "clcm", short: "Stredná oblačnosť" },
  { id: "clch", short: "Vysoká oblačnosť" },
  { id: "ceiling", short: "Základňa oblakov" },
  { id: "lpi", short: "Potenciál bleskov" },
  { id: "htop_con", short: "Vrchol konvekcie" },
  { id: "hbas_con", short: "Základňa konvekcie" },
  { id: "zrazky_con", short: "Konvekčné zrážky" },
  { id: "konv_podiel", short: "Podiel konvekčných" },
  { id: "sat_ir", short: "Simul. satelit IR" },
  { id: "sat_wv", short: "Simul. satelit WV" },
  { id: "ziarenie", short: "Slnečné žiarenie" },
  { id: "tqv", short: "Zrážateľná voda" },
  { id: "mh", short: "Zmiešaná vrstva" },
];

const DWD_LINK =
  '<a href="https://opendata.dwd.de" target="_blank" rel="noopener noreferrer">DWD</a>';
const dwdModel = (id: string, name: string, model: string): MapModelInfo => ({
  id,
  name,
  credit: "DWD",
  attribution: `Model ${model} © ${DWD_LINK}`,
});

/** ICON-D2 – vrstvy ALADIN a búrkové polia navyše (scripts/icon/icon_d2.py). */
const D2_LAYERS = [
  ...withGustMax(ALADIN_LAYERS),
  { id: "uh_max", short: "Helicita UH" },
  { id: "lpi_max", short: "Blesky LPI" },
  { id: "sdi_2", short: "Superbunky SDI-2" },
  { id: "w_ctmax", short: "Výstupný prúd" },
  { id: "echotop", short: "Echotop 18 dBZ" },
];
const ICON_ALL_LAYERS = [...ICON_EU_LAYERS, ...ICON_EU_EXTRA_LAYERS];

/** Ďalšie modely DWD – len admin (/admin/model-dwd). */
export const DWD_ADMIN_MODELS: Array<{
  id: string;
  title: string;
  desc: string;
  manifest: string;
  /** manifest s výškovými poliami (scripts/icon/icon_upper.py --model …) */
  extra?: string;
  info: MapModelInfo;
  layers: Array<{ id: string; short: string }>;
}> = [
  {
    id: "icon-d2",
    title: "ICON-D2 2,2 km",
    desc: "Každé 3 h do +48 h. Búrkové polia: simulovaný radar, helicita UH, blesky LPI, superbunky SDI-2, výstupné prúdy. Pokrýva len územie po ~20,5° v. d. (východ SK chýba).",
    manifest: "icon-d2/latest.json",
    info: dwdModel("icon-d2", "ICON-D2 2,2 km", "ICON-D2"),
    layers: D2_LAYERS,
  },
  {
    id: "icon-d2-ruc",
    title: "ICON-D2-RUC",
    desc: "Rýchly cyklus ICON-D2 s asimiláciou radaru – nový beh každú hodinu do +27 h. Najčerstvejšia predpoveď búrok na najbližšie hodiny.",
    manifest: "icon-d2-ruc/latest.json",
    info: dwdModel("icon-d2-ruc", "ICON-D2-RUC 2,2 km", "ICON-D2-RUC"),
    layers: D2_LAYERS,
  },
  {
    id: "icon-eu-eps",
    title: "ICON-EU-EPS (ansámbel)",
    desc: "40 členov ansámblu ICON-EU: pravdepodobnosť zrážok, snehu, nárazov vetra a CAPE za 24 h okná do +120 h; priemer a horný scenár (90. percentil) zrážok.",
    manifest: "icon-eu-eps/latest.json",
    info: dwdModel("icon-eu-eps", "ICON-EU-EPS 40 členov", "ICON-EU-EPS"),
    layers: [
      { id: "p_r1", short: "Zrážky ≥ 1 mm" },
      { id: "p_r10", short: "Zrážky ≥ 10 mm" },
      { id: "p_r25", short: "Zrážky ≥ 25 mm" },
      { id: "r_mean", short: "Zrážky – priemer" },
      { id: "r_p90", short: "Zrážky – 90. perc." },
      { id: "p_s5", short: "Sneh ≥ 5 cm" },
      { id: "p_g60", short: "Nárazy ≥ 60 km/h" },
      { id: "p_g90", short: "Nárazy ≥ 90 km/h" },
      { id: "p_cape", short: "CAPE ≥ 1000" },
    ],
  },
  {
    id: "icon",
    title: "ICON globálny 13 km",
    desc: "Globálny ICON – behy 00 a 12 UTC až do +180 h (7,5 dňa); do +78 h po hodine, potom po 3 h. Výškové polia (strih, indexy lability, CAPE/CIN, DCAPE, ECAPE) po 3 h do +120 h, potom po 6 h.",
    manifest: "icon/latest.json",
    extra: "icon-upper/latest.json",
    info: dwdModel("icon", "ICON 13 km", "ICON"),
    // výškové polia (ALADIN_UPPER_LAYERS) pridá stránka, keď má model `extra`
    layers: ICON_ALL_LAYERS,
  },
  {
    id: "aicon",
    title: "AICON (umelá inteligencia)",
    desc: "Globálny model DWD založený na strojovom učení – po 3 h do +120 h, len základné polia (teplota, zrážky, vietor, tlak).",
    manifest: "aicon/latest.json",
    info: dwdModel("aicon", "AICON", "AICON"),
    layers: ICON_ALL_LAYERS,
  },
  {
    id: "icon-art-eu",
    title: "ICON-ART (saharský prach)",
    desc: "ICON-EU s chémiou aerosólov: optická hrúbka a množstvo saharského prachu v stĺpci (zákal oblohy, prašný dážď, slabší výkon fotovoltiky).",
    manifest: "icon-art-eu/latest.json",
    info: dwdModel("icon-art-eu", "ICON-ART-EU", "ICON-ART-EU"),
    layers: [
      { id: "prach_aod", short: "Prach – optická hrúbka" },
      { id: "prach_stlpec", short: "Prach v stĺpci" },
    ],
  },
];

/** Výškové polia ALADIN – len admin (scripts/aladin/upper.py, manifest aladin-upper/latest.json). */
export const ALADIN_UPPER_LAYERS: Array<{ id: string; short: string }> = [
  { id: "izoterma0", short: "Nulová izoterma" },
  { id: "strih01", short: "Strih 0–1 km" },
  { id: "strih03", short: "Strih 0–3 km" },
  { id: "strih06", short: "Strih 0–6 km" },
  { id: "li", short: "Lifted index" },
  { id: "si", short: "Showalter" },
  { id: "wmaxshear", short: "WMAXSHEAR" },
  { id: "t2m_iso", short: "Teplota 2 m (izotermy)" },
  { id: "vietor10", short: "Prízemný vietor" },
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

/** Poradie prepínačov v admine (ALADIN aj ICON); vrstvy mimo zoznamu idú na koniec. */
const ADMIN_ORDER = [
  "t_g",
  "t2m_iso",
  "td2m",
  "izoterma0",
  "hzerocl",
  "oblacnost",
  "clcl",
  "clcm",
  "clch",
  "ceiling",
  "zrazky",
  "typ",
  "zrazky_sum",
  "sneh_novy",
  "sneh",
  "vietor10",
  "naraz",
  "naraz_iso",
  "naraz_max",
  "gradient01",
  "gradient03",
  "gradient26",
  "sbcape",
  "mlcape",
  "mucape",
  "ecape",
  "dcape",
  "sbcin",
  "mlcin",
  "mucin",
  "mucape_strih",
  "strih01",
  "strih03",
  "strih06",
];
/** V admine bez „Teplota 2 m“ – nahrádza ju Teplota 2 m (izotermy). */
const ADMIN_HIDDEN = new Set(["t2m"]);

/** Admin: vrstva s izočiarami → verejná vrstva, ktorú nahrádza (keď ju manifest má). */
const ADMIN_REPLACES: Record<string, string> = { naraz_iso: "naraz" };

/** Vrstvy, ktoré manifest má, bez tých, ktoré nahrádza dostupná vrstva s izočiarami. */
export function visibleLayers<T extends { id: string }>(
  layers: T[],
  manifest: AladinManifest | null,
): T[] {
  if (!manifest) return layers;
  const ids = new Set(layers.map((l) => l.id));
  const replaced = new Set(
    Object.entries(ADMIN_REPLACES)
      .filter(([by]) => ids.has(by) && manifest.layers[by])
      .map(([, id]) => id),
  );
  return layers.filter((l) => manifest.layers[l.id] && !replaced.has(l.id));
}

/** Zlúči zoznamy vrstiev pre admin: bez duplicít a skrytých, zoradené podľa ADMIN_ORDER. */
export function adminLayers(
  ...lists: Array<Array<{ id: string; short: string }>>
): Array<{ id: string; short: string }> {
  const seen = new Set<string>();
  const withIso = withGustMax(lists.flat()).flatMap((l) =>
    l.id === "naraz" ? [l, { id: "naraz_iso", short: l.short }] : [l],
  );
  const all = withIso.filter((l) => {
    if (ADMIN_HIDDEN.has(l.id) || seen.has(l.id)) return false;
    seen.add(l.id);
    return true;
  });
  const rank = (id: string) => {
    const i = ADMIN_ORDER.indexOf(id);
    return i < 0 ? ADMIN_ORDER.length : i;
  };
  return all
    .map((l, i) => ({ l, i }))
    .sort((a, b) => rank(a.l.id) - rank(b.l.id) || a.i - b.i)
    .map((x) => x.l);
}

/** ECMWF IFS open data – len výškové polia (scripts/ecmwf/ifs_upper.py, manifest ecmwf-upper/latest.json). */
export const ECMWF_MODEL_INFO: MapModelInfo = {
  id: "ecmwf",
  name: "ECMWF IFS 0,25°",
  credit: "ECMWF",
  attribution:
    'Model IFS © <a href="https://www.ecmwf.int/en/forecasts/datasets/open-data" target="_blank" rel="noopener noreferrer">ECMWF</a> (CC BY 4.0)',
};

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
