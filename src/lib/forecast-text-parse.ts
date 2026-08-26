/**
 * Jednoduchý parser slovenského textu predpovede.
 * Z textu vytiahne javy (oblačnosť, zrážky…), oblasti a teploty
 * a priradí ich k niekoľkým reprezentatívnym bodom na mape (nie ku každému okresu).
 */
import { DISTRICT_CENTERS, type DistrictCenter } from "@/lib/district-centers";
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
  { kind: "snezenie", words: ["snez", "sneh", "snezen"] },
  { kind: "prehanky", words: ["prehank", "prehan"] },
  { kind: "dazd", words: ["dazd", "dazdiv", "zrazk", "prsat", "prsi", "mrhol"] },
  { kind: "hmla", words: ["hmla", "hmly", "hmlist"] },
  { kind: "oblacno", words: ["zamracen", "oblacno", "zatiahnut", "vela oblacnosti"] },
  { kind: "polojasno", words: ["polojasno", "polooblacno", "premenliv"] },
  { kind: "jasno", words: ["jasno", "slnecno", "bez oblac", "vyjasnen"] },
];

type AreaFilter = (d: DistrictCenter) => boolean;

/**
 * Slovné oblasti → filter okresov a počet ikon, ktoré sa v oblasti vykreslia.
 * Zložené smery (severovýchod…) musia byť pred jednoduchými.
 */
const COMPOUND_WORDS = ["severovychod", "juhovychod", "severozapad", "juhozapad"];

const AREAS: { words: string[]; filter: AreaFilter; spots: number; compound?: boolean }[] = [
  // zložené smery
  { compound: true, words: ["severovychod"], filter: (d) => d.lat >= 48.85 && d.lon >= 20.6, spots: 2 },
  { compound: true, words: ["juhovychod"], filter: (d) => d.lat < 48.85 && d.lon >= 20.4, spots: 2 },
  { compound: true, words: ["severozapad"], filter: (d) => d.lat >= 48.85 && d.lon < 19.3, spots: 2 },
  { compound: true, words: ["juhozapad"], filter: (d) => d.lat < 48.85 && d.lon < 19.0, spots: 2 },
  // hlavné smery
  { words: ["zapade", "zapadne slovensk", "zapad slovenska", "zapadnej polovic"], filter: (d) => d.lon < 18.6, spots: 2 },
  { words: ["strede", "stredne slovensk", "stred slovenska", "strednom slovensku"], filter: (d) => d.lon >= 18.6 && d.lon < 20.6, spots: 2 },
  { words: ["vychode", "vychodne slovensk", "vychod slovenska", "vychodnej polovic"], filter: (d) => d.lon >= 20.6, spots: 2 },
  { words: ["severe", "severne slovensk", "sever slovenska", "severnej polovic"], filter: (d) => d.lat >= 48.95, spots: 3 },
  { words: ["juhu", "juzne slovensk", "juh slovenska", "juznej polovic"], filter: (d) => d.lat < 48.6, spots: 3 },
];

const ALL_AREA_WORDS = [
  "celom uzemi",
  "celom slovensku",
  "vsade",
  "na slovensku",
  "miestami",
  "ojedinele",
  "vacsine uzemia",
];

const DISTRICT_INDEX = DISTRICT_CENTERS.map((d) => ({ d, key: fold(d.name) }));
const REGION_INDEX = Array.from(new Set(Object.values(OKRES_REGION))).map((region) => ({
  region,
  key: fold(region),
  districts: DISTRICT_CENTERS.filter((d) => OKRES_REGION[d.name] === region),
}));

/** Kmeň slova bez koncovky, aby sedeli aj pády („Orava“ ↔ „na Orave“). */
function stem(key: string): string {
  return key.length > 4 ? key.replace(/[aeiouy]$/, "") : key;
}

/** Vyberie n dobre rozmiestnených okresov zo skupiny (najprv stredový, potom najvzdialenejšie). */
function pickSpots(list: DistrictCenter[], n: number): DistrictCenter[] {
  if (list.length <= n) return list;
  const cx = list.reduce((s, d) => s + d.lon, 0) / list.length;
  const cy = list.reduce((s, d) => s + d.lat, 0) / list.length;
  const dist = (a: DistrictCenter, x: number, y: number) => (a.lon - x) ** 2 + (a.lat - y) ** 2;
  const picked: DistrictCenter[] = [
    list.reduce((best, d) => (dist(d, cx, cy) < dist(best, cx, cy) ? d : best), list[0]!),
  ];
  while (picked.length < n) {
    const next = list
      .filter((d) => !picked.includes(d))
      .reduce((best, d) => {
        const score = Math.min(...picked.map((p) => dist(d, p.lon, p.lat)));
        const bestScore = Math.min(...picked.map((p) => dist(best, p.lon, p.lat)));
        return score > bestScore ? d : best;
      });
    picked.push(next);
  }
  return picked;
}

/** Nájde reprezentatívne okresy pre úsek textu (priamy okres, región alebo svetová strana). */
function spotsForSegment(segFolded: string): DistrictCenter[] {
  const out = new Map<string, DistrictCenter>();

  for (const { d, key } of DISTRICT_INDEX) {
    if (segFolded.includes(stem(key))) out.set(d.name, d);
  }
  for (const r of REGION_INDEX) {
    if (segFolded.includes(stem(r.key))) {
      pickSpots(r.districts, 1).forEach((d) => out.set(d.name, d));
    }
  }
  const hasCompound = COMPOUND_WORDS.some((w) => segFolded.includes(w));
  for (const a of AREAS) {
    if (hasCompound && !a.compound) continue;
    if (a.words.some((w) => segFolded.includes(w))) {
      pickSpots(DISTRICT_CENTERS.filter(a.filter), a.spots).forEach((d) => out.set(d.name, d));
    }
  }
  if (!out.size && ALL_AREA_WORDS.some((w) => segFolded.includes(w))) {
    pickSpots([...DISTRICT_CENTERS], 5).forEach((d) => out.set(d.name, d));
  }
  return [...out.values()];
}

function phenomenonFor(segFolded: string): ForecastIconKind | null {
  for (const p of PHENOMENA) {
    if (p.words.some((w) => segFolded.includes(w))) return p.kind;
  }
  return null;
}

const NUM = "-?\\d{1,2}(?:[.,]\\d)?";

/** Teploty v úseku – rozsah („od 20 do 22“, „24 až 28“) alebo jedna hodnota. */
function tempsFor(seg: string): { from: number | null; to: number | null; all: number[] } {
  const ok = (n: number) => Number.isFinite(n) && n >= -40 && n <= 45;
  const toNum = (s: string) => Number(s.replace(",", "."));

  const range =
    seg.match(new RegExp(`od\\s*(${NUM})\\s*(?:°?\\s*c|stup\\w*)?\\s*do\\s*(${NUM})`, "i")) ??
    seg.match(new RegExp(`(${NUM})\\s*(?:az|do|-|–)\\s*(${NUM})\\s*(?:°|stup)`, "i")) ??
    seg.match(new RegExp(`(${NUM})\\s*az\\s*(${NUM})`, "i"));

  const all = (seg.match(new RegExp(`${NUM}\\s*(?:°\\s*c|stup\\w*)?`, "gi")) ?? [])
    .map((m) => toNum(m.replace(/[^\d,.\-]/g, "")))
    .filter(ok);

  if (range) {
    const a = toNum(range[1]!);
    const b = toNum(range[2]!);
    if (ok(a) && ok(b)) return { from: Math.min(a, b), to: Math.max(a, b), all };
  }
  const single = all.length ? all[all.length - 1]! : null;
  return { from: single, to: null, all };
}

export type ParsedForecastText = {
  icons: ForecastIconPlacement[];
  tempMin: number | null;
  tempMax: number | null;
};

/**
 * Rozdelí text na úseky (veta / čiarka) a z každého odvodí jav + oblasť + teplotu.
 * Vracia niekoľko ikon pre kľúčové oblasti a globálne min/max teploty.
 */
export function parseForecastText(text: string): ParsedForecastText {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return { icons: [], tempMin: null, tempMax: null };

  const segments = clean
    .split(/[.;!?]|,/g)
    .map((s) => s.trim())
    .filter(Boolean);

  const spots = new Map<
    string,
    { kind: ForecastIconKind; temp: number | null; tempTo: number | null }
  >();
  const allTemps: number[] = [];
  let lastKind: ForecastIconKind | null = null;
  let lastRange: { from: number; to: number } | null = null;

  for (const seg of segments) {
    const f = fold(seg);
    const t = tempsFor(f);
    allTemps.push(...t.all);
    if (t.from !== null && t.to !== null) lastRange = { from: t.from, to: t.to };

    const found = phenomenonFor(f);
    const kind: ForecastIconKind | null = found ?? lastKind;
    if (found) lastKind = found;
    if (!kind) continue;

    const list = spotsForSegment(f);
    if (!list.length) continue;

    for (const d of list) {
      const prev = spots.get(d.name);
      const rank = (k: ForecastIconKind) => PHENOMENA.findIndex((p) => p.kind === k);
      const strongerKind = prev && rank(prev.kind) < rank(kind) ? prev.kind : kind;
      spots.set(d.name, {
        kind: strongerKind,
        temp: t.from ?? prev?.temp ?? null,
        tempTo: t.to ?? prev?.tempTo ?? null,
      });
    }
  }

  // jav bez oblasti → rozmiestni ho po celom území
  if (!spots.size && lastKind) {
    for (const d of pickSpots([...DISTRICT_CENTERS], 5)) {
      spots.set(d.name, { kind: lastKind, temp: null, tempTo: null });
    }
  }

  // ak text obsahuje rozmedzie teplôt, doplň ho k ikonám bez teploty
  if (lastRange) {
    for (const [name, v] of spots) {
      if (v.temp === null) spots.set(name, { ...v, temp: lastRange.from, tempTo: lastRange.to });
    }
  }

  const icons: ForecastIconPlacement[] = [...spots.entries()].map(([district, v]) => ({
    id: `auto-${district}`,
    kind: v.kind,
    district,
    temp: v.temp,
    tempTo: v.tempTo,
    auto: true,
  }));

  return {
    icons,
    tempMin: allTemps.length ? Math.round(Math.min(...allTemps)) : null,
    tempMax: allTemps.length ? Math.round(Math.max(...allTemps)) : null,
  };
}
