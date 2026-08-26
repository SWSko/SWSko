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
  { compound: true, words: ["severozapad"], filter: (d) => d.lat >= 48.9 && d.lon < 19.3, spots: 2 },
  { compound: true, words: ["juhozapad"], filter: (d) => d.lat < 48.65 && d.lon < 18.6, spots: 2 },
  // hlavné smery
  { words: ["zapade", "zapadne slovensk", "zapadnom slovensk", "zapad slovenska", "zapadnej polovic"], filter: (d) => d.lon < 18.6, spots: 2 },
  { words: ["strede", "stredne slovensk", "strednom slovensk", "stred slovenska"], filter: (d) => d.lon >= 18.6 && d.lon < 20.6, spots: 2 },
  { words: ["vychode", "vychodne slovensk", "vychodnom slovensk", "vychod slovenska", "vychodnej polovic"], filter: (d) => d.lon >= 20.6, spots: 2 },
  { words: ["severe", "severne slovensk", "severnom slovensk", "sever slovenska", "severnej polovic"], filter: (d) => d.lat >= 48.95, spots: 3 },
  { words: ["juhu", "juzne slovensk", "juznom slovensk", "juh slovenska", "juznej polovic"], filter: (d) => d.lat < 48.6, spots: 3 },
];

const districtsNamed = (names: string[]): DistrictCenter[] =>
  names
    .map((name) => DISTRICT_CENTERS.find((district) => district.name === name))
    .filter((district): district is DistrictCenter => Boolean(district));

function addArea(
  members: Map<string, DistrictCenter>,
  spots: Map<string, DistrictCenter>,
  areaMembers: DistrictCenter[],
  areaSpots: DistrictCenter[],
) {
  areaMembers.forEach((district) => members.set(district.name, district));
  areaSpots.forEach((district) => spots.set(district.name, district));
}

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

type AreaMatch = {
  members: DistrictCenter[];
  spots: DistrictCenter[];
  broad: boolean;
};

/** Nájde celé územie aj reprezentatívne body pre pomenovanú oblasť. */
function areaForSegment(segFolded: string): AreaMatch {
  const members = new Map<string, DistrictCenter>();
  const spots = new Map<string, DistrictCenter>();

  for (const { d, key } of DISTRICT_INDEX) {
    if (segFolded.includes(stem(key))) {
      members.set(d.name, d);
      spots.set(d.name, d);
    }
  }
  for (const r of REGION_INDEX) {
    if (segFolded.includes(stem(r.key))) {
      r.districts.forEach((d) => members.set(d.name, d));
      pickSpots(r.districts, 1).forEach((d) => spots.set(d.name, d));
    }
  }
  const hasCompound = COMPOUND_WORDS.some((w) => segFolded.includes(w));
  const southOfCentral = /juh\w*\s+(?:cast\w*\s+)?stredn\w*(?:ho|e|om)?\s+slovensk/.test(segFolded);
  const southOfEast = /juh\w*\s+(?:cast\w*\s+)?vychodn\w*(?:ho|e|om)?\s+slovensk/.test(segFolded);
  if (southOfCentral) {
    const areaMembers = DISTRICT_CENTERS.filter(
      (d) => d.lon >= 18.6 && d.lon < 20.6 && d.lat < 48.75,
    );
    addArea(members, spots, areaMembers, pickSpots(areaMembers, 2));
  }
  if (southOfEast) {
    const areaMembers = DISTRICT_CENTERS.filter((d) => d.lon >= 20.6 && d.lat < 48.85);
    addArea(members, spots, areaMembers, pickSpots(areaMembers, 2));
  }

  // Vysoké Tatry nie sú okres, preto ich reprezentujú body Poprad a Kežmarok.
  if (/vysok\w*\s+tatr/.test(segFolded)) {
    const areaMembers = districtsNamed(["Poprad", "Kežmarok"]);
    addArea(members, spots, areaMembers, districtsNamed(["Poprad"]));
  }
  for (const a of AREAS) {
    if (hasCompound && !a.compound) continue;
    if ((southOfCentral || southOfEast) && a.words.includes("juhu")) continue;
    if (a.words.some((w) => segFolded.includes(w))) {
      const areaMembers = DISTRICT_CENTERS.filter(a.filter);
      const isWest = a.words.includes("zapade");
      // Pri západnom Slovensku musí byť jeden bod priamo na Záhorí.
      const areaSpots = isWest
        ? [...districtsNamed(["Malacky"]), ...pickSpots(areaMembers.filter((d) => d.name !== "Malacky"), 1)]
        : pickSpots(areaMembers, a.spots);
      addArea(members, spots, areaMembers, areaSpots);
    }
  }
  const broad = ALL_AREA_WORDS.some((w) => segFolded.includes(w));
  if (!members.size && broad) {
    DISTRICT_CENTERS.forEach((d) => members.set(d.name, d));
    pickSpots([...DISTRICT_CENTERS], 5).forEach((d) => spots.set(d.name, d));
  }
  return { members: [...members.values()], spots: [...spots.values()], broad };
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
 * Každú vetu spracuje ako samostatnú oblasť. Čiarkou oddelené časti používa
 * iba na rozlíšenie viacerých javov v jednej vete.
 * Vracia niekoľko ikon pre kľúčové oblasti a globálne min/max teploty.
 */
export function parseForecastText(text: string): ParsedForecastText {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return { icons: [], tempMin: null, tempMax: null };

  const sentences = clean
    .split(/[.!?;]+/g)
    .map((s) => s.trim())
    .filter(Boolean);

  const conditions: Array<{ kind: ForecastIconKind; area: AreaMatch }> = [];
  const temperatures: Array<{ area: AreaMatch; from: number; to: number | null }> = [];
  const allTemps: number[] = [];

  for (const sentence of sentences) {
    const f = fold(sentence);
    const t = tempsFor(f);
    allTemps.push(...t.all);

    const clauses = f.split(/,/g).map((clause) => clause.trim()).filter(Boolean);
    for (const clause of clauses) {
      const found = phenomenonFor(clause);
      if (found) {
        let area = areaForSegment(clause);
        if (!area.members.length) area = areaForSegment(f);
        if (!area.members.length) {
          area = {
            members: [...DISTRICT_CENTERS],
            spots: pickSpots([...DISTRICT_CENTERS], 5),
            broad: true,
          };
        }
        conditions.push({ kind: found, area });
      }
    }

    if (t.from !== null) {
      const area = areaForSegment(f);
      if (area.spots.length) temperatures.push({ area, from: t.from, to: t.to });
    }
  }

  const kindForDistrict = (district: DistrictCenter): ForecastIconKind => {
    for (let i = conditions.length - 1; i >= 0; i--) {
      const condition = conditions[i];
      if (condition?.area.members.some((member) => member.name === district.name)) {
        return condition.kind;
      }
    }
    return conditions.at(-1)?.kind ?? "oblacno";
  };

  const spots = new Map<
    string,
    { kind: ForecastIconKind; temp: number | null; tempTo: number | null }
  >();

  // Teplotné body majú prednosť, aby sa ich rozsahy nestratili pri blízkej ikone počasia.
  for (const temperature of temperatures) {
    for (const district of temperature.area.spots) {
      spots.set(district.name, {
        kind: kindForDistrict(district),
        temp: temperature.from,
        tempTo: temperature.to,
      });
    }
  }

  // Špecifická oblasť (napr. východ) prepisuje všeobecné „na väčšine územia“.
  conditions.forEach((condition, conditionIndex) => {
    const overridden = new Set(
      conditions
        .slice(conditionIndex + 1)
        .filter((later) => !later.area.broad)
        .flatMap((later) => later.area.members.map((member) => member.name)),
    );
    const candidates = condition.area.broad
      ? condition.area.members.filter((district) => !overridden.has(district.name))
      : condition.area.spots;
    const displaySpots = condition.area.broad ? pickSpots(candidates, 5) : candidates;
    for (const district of displaySpots) {
      if (!spots.has(district.name)) {
        spots.set(district.name, { kind: condition.kind, temp: null, tempTo: null });
      }
    }
  });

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
