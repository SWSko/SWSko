/**
 * Oficiálne úhrny zrážok SHMÚ zo všetkých zrážkomerných staníc
 * (automatické meteostanice + zrážkomerná sieť, ~480 staníc).
 * Zdroj: verejná stránka SHMÚ „Úhrn zrážok — celé Slovensko“.
 */
export type ShmuPrecipStation = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  mm: number;
};

export type ShmuPrecipResult = {
  stations: ShmuPrecipStation[];
  /** popis obdobia priamo zo SHMÚ (napr. „za 24 hod. k dátumu a času 11.9.2026 11:00“) */
  label: string | null;
};

const URL_BASE = "https://www.shmu.sk/sk/?id=hydro_zra_all&page=1&uhrny=";

const STATION_RE =
  /\{nazov:'(.*?)',lat:([\d.]+),lon:([\d.]+),ids:'.*?',value:'(.*?)',uid:'(.*?)'\}/g;

const cache = new Map<number, { at: number; data: ShmuPrecipResult }>();
const TTL_MS = 5 * 60_000;

/** Úhrny zrážok za posledných `hours` hodín pre všetky stanice SHMÚ. */
export async function fetchShmuPrecipSums(hours: 1 | 6 | 24): Promise<ShmuPrecipResult> {
  const hit = cache.get(hours);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;

  const res = await fetch(`${URL_BASE}${hours}`, {
    headers: { "user-agent": "Mozilla/5.0 (compatible; SWS/1.0)" },
  });
  if (!res.ok) throw new Error(`SHMÚ ${res.status}`);
  const html = await res.text();

  const stations: ShmuPrecipStation[] = [];
  for (const m of html.matchAll(STATION_RE)) {
    const [, rawName, lat, lon, value, uid] = m;
    const mm = Number.parseFloat((value ?? "").replace(",", "."));
    const la = Number.parseFloat(lat ?? "");
    const lo = Number.parseFloat(lon ?? "");
    if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
    // názov má tvar „11060 - Osturňa“ — číselný indikatív odrežeme
    const name = (rawName ?? "").replace(/^\d+\s*-\s*/, "").trim();
    stations.push({
      id: uid ?? name,
      name,
      lat: la,
      lon: lo,
      mm: Number.isFinite(mm) ? mm : 0,
    });
  }

  const label = html.match(/Úhrny zrážok za[^<]*/)?.[0]?.trim() ?? null;
  const data: ShmuPrecipResult = { stations, label };
  if (stations.length) cache.set(hours, { at: Date.now(), data });
  return data;
}
