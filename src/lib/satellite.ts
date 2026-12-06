import type { CountryCode } from "@/lib/countries";

/** Družicové snímky Meteosat z verejnej WMS služby EUMETSAT (view.eumetsat.int). */

export type SatelliteLayerId = "geocolour" | "ir" | "convection";

export type SatelliteLayer = {
  id: SatelliteLayerId;
  wms: string;
  label: string;
  hint: string;
  /** krok snímok v minútach */
  stepMin: number;
  /** o koľko minút neskôr je snímok bezpečne dostupný */
  lagMin: number;
};

export const SATELLITE_LAYERS: SatelliteLayer[] = [
  {
    id: "geocolour",
    wms: "mtg_fd:rgb_geocolour",
    label: "Farebný",
    hint: "Cez deň skutočné farby, v noci oblačnosť a svetlá miest.",
    stepMin: 10,
    lagMin: 20,
  },
  {
    id: "ir",
    wms: "mtg_fd:ir105_hrfi",
    label: "Infračervený",
    hint: "Oblačnosť vo dne aj v noci – čím belší oblak, tým vyšší a studenší vrchol.",
    stepMin: 10,
    lagMin: 20,
  },
  {
    id: "convection",
    wms: "msg_fes:rgb_convection",
    label: "Búrky",
    hint: "Zvýrazní silné búrkové oblaky (žlté a oranžové odtiene). Najlepší cez deň.",
    stepMin: 15,
    lagMin: 25,
  },
];

type Box = { south: number; west: number; north: number; east: number };

/** Výrez snímky (s okrajom), počiatočný pohľad a okresy pre každú krajinu. */
export const SATELLITE_REGIONS: Record<CountryCode, { bounds: Box; view: Box; districts: string }> = {
  SK: {
    bounds: { south: 46.0, west: 14.0, north: 51.3, east: 25.0 },
    view: { south: 47.6, west: 16.7, north: 49.7, east: 22.7 },
    districts: "/data/sk-districts.geojson",
  },
  CZ: {
    bounds: { south: 47.6, west: 10.8, north: 52.0, east: 20.2 },
    view: { south: 48.5, west: 12.0, north: 51.1, east: 18.9 },
    districts: "/data/cz-districts.geojson",
  },
  AT: {
    bounds: { south: 45.4, west: 8.4, north: 50.0, east: 18.2 },
    view: { south: 46.3, west: 9.4, north: 49.1, east: 17.2 },
    districts: "/data/at-districts.geojson",
  },
  PL: {
    bounds: { south: 48.2, west: 12.8, north: 55.6, east: 25.4 },
    view: { south: 48.9, west: 13.9, north: 55.0, east: 24.3 },
    districts: "/data/pl-districts.geojson",
  },
  HU: {
    bounds: { south: 44.9, west: 15.0, north: 49.3, east: 24.0 },
    view: { south: 45.6, west: 16.0, north: 48.7, east: 22.95 },
    districts: "/data/hu-districts.geojson",
  },
};

/** Výrez pre Slovensko (spätná kompatibilita). */
export const SATELLITE_BOUNDS = SATELLITE_REGIONS.SK.bounds;

const R = 6378137;
const mercX = (lon: number) => (lon * Math.PI * R) / 180;
const mercY = (lat: number) => R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

/** Časy snímok (najstarší prvý) za posledných `hours` hodín. */
export function satelliteTimes(layer: SatelliteLayer, hours = 2, now = Date.now()): number[] {
  const step = layer.stepMin * 60_000;
  const latest = Math.floor((now - layer.lagMin * 60_000) / step) * step;
  const count = Math.round((hours * 60) / layer.stepMin) + 1;
  return Array.from({ length: count }, (_, i) => latest - (count - 1 - i) * step);
}

/** URL obrázka WMS GetMap v projekcii Web Mercator pre celý výrez. */
export function satelliteImageUrl(
  layer: SatelliteLayer,
  time: number,
  width = 1400,
  b: Box = SATELLITE_BOUNDS,
): string {
  const x0 = mercX(b.west);
  const x1 = mercX(b.east);
  const y0 = mercY(b.south);
  const y1 = mercY(b.north);
  const height = Math.round((width * (y1 - y0)) / (x1 - x0));
  const params = new URLSearchParams({
    service: "WMS",
    version: "1.3.0",
    request: "GetMap",
    layers: layer.wms,
    styles: "",
    crs: "EPSG:3857",
    bbox: [x0, y0, x1, y1].map((v) => v.toFixed(0)).join(","),
    width: String(width),
    height: String(height),
    format: "image/jpeg",
    time: new Date(time).toISOString().replace(".000Z", "Z"),
  });
  return `https://view.eumetsat.int/geoserver/wms?${params.toString()}`;
}
