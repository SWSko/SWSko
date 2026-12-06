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

/** Zobrazený výrez: Slovensko a okolie. */
export const SATELLITE_BOUNDS = { south: 46.0, west: 14.0, north: 51.3, east: 25.0 };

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
export function satelliteImageUrl(layer: SatelliteLayer, time: number, width = 1400): string {
  const b = SATELLITE_BOUNDS;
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
