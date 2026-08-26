/**
 * Jednoduchý parser slovenského textu predpovede.
 * Z textu vytiahne javy (oblačnosť, zrážky…), oblasti a teploty
 * a priradí ich k okresom, aby sa dali automaticky vykresliť na mapu.
 */
import { DISTRICT_CENTERS } from "@/lib/district-centers";
import { OKRES_REGION } from "@/lib/sk-regions";
import type { ForecastIconKind, ForecastIconPlacement } from "@/lib/forecast-image.types";

/** Odstráni diakritiku a zjednotí na malé písmená. */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Kľúčové slová javov – poradie určuje prioritu (skôr = silnejší jav). */
const PHENOMENA: { kind: ForecastIconKind; words: string[] }[] = [
  { kind: "burky", words: ["burk", "burac", "blesk"] },
  { kind: "snezenie", words: ["snez", "sneh", "snah", "snezen"] },
  { kind: "prehanky", words: ["prehank", "prehan", "dazdov prehank"] },
  { kind: "dazd", words: ["dazd", "dazdiv", "zrazk", "prsat", "prsi", "mrhol"] },
  { kind: "hmla", words: ["hmla", "hmly", "hmlist"] },
  { kind: "oblacno", words: ["zamracen", "oblacno", "zatiahnut", "vela oblacnosti"] },
  { kind: "polojasno", words: ["polojasno", "polooblacno", "premenliv"] },
  { kind: "jasno", words: ["jasno", "slnecno", "bez oblac", "vyjasnen"] },
];

type AreaFilter = (d: { name: string; lat: number; lon: number }) => boolean;

/** Slovné oblasti → filter okresov. */
const AREAS: { words: string[]; filter: AreaFilter }[] = [
  { words: ["na zapade", "zapadne slovensko", "zapad slovenska", "zapadnej polovici"], filter: (d) => d.lon < 18.6 },
  { words: ["na strede", "v strede", "stredne slovensko", "stred slovenska", "strednom slovensku"], filter: (d) => d.lon >= 18.6 && d.lon < 20.6 },
  { words: ["na vychode", "vychodne slovensko", "vychod slovenska", "vychodnej polovici"], filter: (d) => d.lon >= 20.6 },
  { words: ["na severe", "severne slovensko", "sever slovenska", "severnej polovici"], filter: (d) => d.lat >= 48.95 },
  { words: ["na juhu", "juzne slovensko", "juh slovenska", "juznej polovici"], filter: (d) => d.lat < 48.6 },
];

const ALL_AREA_WORDS = ["celom uzemi", "celom slovensku", "vsade", "na slovensku", "miestami", "ojedinele"];

const DISTRICT_INDEX = DISTRICT_CENTERS.map((d) => ({ d, key: fold(d.name) }));
const REGION_INDEX = Array.from(new Set(Object.values(OKRES_REGION))).map((region) => ({
  region,
  key: fold(region),
  districts: Object.entries(OKRES_REGION)
    .filter(([, r]) => r === region)
    .map(([name]) => name),
}));

/** Nájde okresy spomenuté v úseku textu (oblasť, región alebo priamo okres). */
function districtsForSegment(segFolded: string): string[] {
  const out = new Set<string>();

  for (const { d, key } of DISTRICT_INDEX) {
    if (segFolded.includes(key)) out.add(d.name);
  }
  for (const r of REGION_INDEX) {
    if (segFolded.includes(r.key)) r.districts.forEach((n) => out.add(n));
  }
  for (const a of AREAS) {
    if (a.words.some((w) => segFolded.includes(w))) {
      DISTRICT_CENTERS.filter(a.filter).forEach((d) => out.add(d.name));
    }
  }
  if (!out.size && ALL_AREA_WORDS.some((w) => segFolded.includes(w))) {
    DISTRICT_CENTERS.forEach((d) => out.add(d.name));
  }
  return [...out];
}

function phenomenonFor(segFolded: string): ForecastIconKind | null {
  for (const p of PHENOMENA) {
    if (p.words.some((w) => segFolded.includes(w))) return p.kind;
  }
  return null;
}

/** Teploty v úseku: „24 až 28“, „okolo 25“, „-3 °C“. */
function tempsFor(seg: string): number[] {
  const matches = seg.match(/-?\d{1,2}(?:[.,]\d)?\s*(?:°\s*c|st\.?\s*c)?/gi) ?? [];
  return matches
    .map((m) => Number(m.replace(/[^\d,.\-]/g, "").replace(",", ".")))
    .filter((n) => Number.isFinite(n) && n >= -40 && n <= 45);
}

export type ParsedForecastText = {
  icons: ForecastIconPlacement[];
  tempMin: number | null;
  tempMax: number | null;
};

/**
 * Rozdelí text na úseky (veta / čiarka) a z každého odvodí jav + oblasť + teplotu.
 * Vracia ikony pre okresy a globálne min/max teploty.
 */
export function parseForecastText(text: string): ParsedForecastText {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return { icons: [], tempMin: null, tempMax: null };

  const segments = clean
    .split(/[.;!?]|,(?=[^,]*\b)/g)
    .map((s) => s.trim())
    .filter(Boolean);

  const byDistrict = new Map<string, { kind: ForecastIconKind; temp: number | null }>();
  const allTemps: number[] = [];
  let lastKind: ForecastIconKind | null = null;

  for (const seg of segments) {
    const f = fold(seg);
    const temps = tempsFor(seg);
    allTemps.push(...temps);

    const found: ForecastIconKind | null = phenomenonFor(f);
    const kind: ForecastIconKind | null = found ?? lastKind;
    if (!kind) continue;
    if (found) lastKind = found;

    const districts = districtsForSegment(f);
    if (!districts.length) continue;

    const segTemp = temps.length ? Math.round(Math.max(...temps)) : null;
    for (const name of districts) {
      const prev = byDistrict.get(name);
      const strongerKind =
        prev && PHENOMENA.findIndex((p) => p.kind === prev.kind) <
          PHENOMENA.findIndex((p) => p.kind === kind)
          ? prev.kind
          : kind;
      byDistrict.set(name, {
        kind: strongerKind,
        temp: segTemp ?? prev?.temp ?? null,
      });
    }
  }

  // ak nikde nebola oblasť, ale je jav → aplikuj na celé Slovensko
  if (!byDistrict.size && lastKind) {
    for (const d of DISTRICT_CENTERS) byDistrict.set(d.name, { kind: lastKind, temp: null });
  }

  const icons: ForecastIconPlacement[] = [...byDistrict.entries()].map(([district, v]) => ({
    id: `auto-${district}`,
    kind: v.kind,
    district,
    temp: v.temp,
    auto: true,
  }));

  return {
    icons,
    tempMin: allTemps.length ? Math.round(Math.min(...allTemps)) : null,
    tempMax: allTemps.length ? Math.round(Math.max(...allTemps)) : null,
  };
}
