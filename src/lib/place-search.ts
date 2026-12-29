import type { DistrictCenter } from "@/lib/district-centers";
import { filterDistricts, foldText } from "@/lib/district-search";

/** Obec SR s okresom (public/data/sk-obce.json). */
export type Obec = { n: string; o: string; lat: number; lon: number };
/** Výsledok hľadania: okres alebo obec, ktorá k okresu patrí. */
export type PlaceHit = {
  key: string;
  label: string;
  okres: string;
  sub?: string;
  /** názov obce; pri okrese chýba */
  obec?: string;
};

/** najviac toľko obcí pod okresmi */
const MAX_OBCE = 8;

let obceCache: Promise<Obec[]> | null = null;
/** Obce SR s okresom – načítajú sa raz (~200 kB), až keď ich treba. */
export function loadObce(): Promise<Obec[]> {
  obceCache ??= fetch("/data/sk-obce.json")
    .then((r) => r.json() as Promise<Obec[]>)
    .catch(() => {
      obceCache = null;
      return [];
    });
  return obceCache;
}

/** Okresy zodpovedajúce textu, za nimi obce („Terchová“ → okres Žilina). */
export function searchPlaces(
  districts: DistrictCenter[],
  obce: Obec[] | null,
  query: string,
): PlaceHit[] {
  const ds: PlaceHit[] = filterDistricts(districts, query).map((d) => ({
    key: d.name,
    label: d.name,
    okres: d.name,
  }));
  const q = foldText(query);
  if (!obce || q.length < 2) return ds;
  const starts: PlaceHit[] = [];
  const contains: PlaceHit[] = [];
  for (const o of obce) {
    if (o.n === o.o) continue; // mesto s menom okresu už je medzi okresmi
    const n = foldText(o.n);
    const hit = { key: `${o.n}|${o.o}`, label: o.n, okres: o.o, sub: `okres ${o.o}`, obec: o.n };
    if (n.startsWith(q)) starts.push(hit);
    else if (q.length >= 3 && n.includes(q)) contains.push(hit);
    if (starts.length >= MAX_OBCE) break;
  }
  return [...ds, ...[...starts, ...contains].slice(0, MAX_OBCE)];
}

/** Obec najbližšie k polohe a vzdialenosť v km. */
export function nearestObec(
  obce: Obec[],
  lat: number,
  lon: number,
): { obec: Obec; km: number } | null {
  const kx = Math.cos((lat * Math.PI) / 180) * 111.3;
  let best: { obec: Obec; km: number } | null = null;
  for (const obec of obce) {
    const km = Math.hypot((obec.lat - lat) * 111.1, (obec.lon - lon) * kx);
    if (!best || km < best.km) best = { obec, km };
  }
  return best;
}
