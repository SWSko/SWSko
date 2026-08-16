/**
 * Vyhľadanie najbližšej obce k súradniciam — používa sa pri automatických
 * hláseniach, aby sme namiesto celého okresu uviedli konkrétne miesto.
 */
type Obec = { n: string; o: string; lat: number; lon: number };

let cache: Obec[] | null = null;
let cacheAt = 0;
const TTL = 60 * 60 * 1000;

export async function loadObce(origin: string): Promise<Obec[]> {
  if (cache && Date.now() - cacheAt < TTL) return cache;
  try {
    const res = await fetch(`${origin.replace(/\/$/, "")}/data/sk-obce.json`);
    if (!res.ok) return cache ?? [];
    cache = (await res.json()) as Obec[];
    cacheAt = Date.now();
    return cache;
  } catch {
    return cache ?? [];
  }
}

function distKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const kx = Math.cos((((aLat + bLat) / 2) * Math.PI) / 180) * 111.32;
  const dx = (aLon - bLon) * kx;
  const dy = (aLat - bLat) * 111.13;
  return Math.hypot(dx, dy);
}

/** najbližšia obec k bodu; ak je zadaný okres, uprednostní obce v ňom */
export function nearestObec(
  obce: Obec[],
  lat: number,
  lon: number,
  okres?: string | null,
): { name: string; okres: string; distKm: number } | null {
  const pool = okres ? obce.filter((o) => o.o === okres) : obce;
  const list = pool.length ? pool : obce;
  let best: Obec | null = null;
  let bestD = Infinity;
  for (const o of list) {
    const d = distKm(lat, lon, o.lat, o.lon);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best ? { name: best.n, okres: best.o, distKm: bestD } : null;
}

/** textový popis miesta, napr. „Holíč (okres Skalica)“ */
export async function describePlace(
  origin: string,
  lat: number | null | undefined,
  lon: number | null | undefined,
  okres: string,
): Promise<string> {
  if (lat == null || lon == null) return `okres ${okres}`;
  const obce = await loadObce(origin);
  const hit = nearestObec(obce, lat, lon, okres);
  if (!hit) return `okres ${okres}`;
  const near = hit.distKm > 6 ? "okolie obce " : "";
  return `${near}${hit.name} (okres ${hit.okres})`;
}
