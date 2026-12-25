import type { FeatureCollection } from "geojson";

export const SK_DISTRICTS_URL = "/data/sk-districts.geojson";

const pending = new Map<string, Promise<FeatureCollection>>();

/** Hranice sa na stránke stiahnu len raz, aj keď ich naraz potrebuje viac máp. Výsledok nemeniť. */
export function loadGeo(url: string = SK_DISTRICTS_URL): Promise<FeatureCollection> {
  const hit = pending.get(url);
  if (hit) return hit;
  const load = fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.json() as Promise<FeatureCollection>;
  });
  pending.set(url, load);
  // neúspech si nepamätáme, ďalší pokus stiahne súbor znova
  load.catch(() => pending.delete(url));
  return load;
}
