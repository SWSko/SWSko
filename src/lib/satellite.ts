import type { CountryCode } from "@/lib/countries";

/** Družicové snímky Meteosat z verejnej WMS služby EUMETSAT (view.eumetsat.int). */

export type SatelliteLayerId = "geocolour" | "ir" | "microphysics" | "convection" | "airmass";

export type SatelliteLayer = {
  id: SatelliteLayerId;
  wms: string;
  label: string;
  hint: string;
  /** krok snímok v minútach */
  stepMin: number;
  /** o koľko minút neskôr je snímok bezpečne dostupný (záloha, keď nevieme zistiť najnovší) */
  lagMin: number;
  /** dĺžka animácie v hodinách (predvolene 2) */
  hours?: number;
  /** iný zdroj v noci (keď je slnko pod obzorom) */
  night?: { wms: string; stepMin: number; lagMin: number; hint: string };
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
    id: "microphysics",
    wms: "msg_rss:rgb_microphysics_nrt",
    label: "Mikrofyzika",
    hint: "Hrúbka oblakov, veľkosť častíc a voda/ľad – nové búrky sú oranžové. Rýchle skenovanie každých 5 minút.",
    stepMin: 5,
    lagMin: 15,
    hours: 1,
    night: {
      wms: "mtg_fd:rgb_fog",
      stepMin: 10,
      lagMin: 25,
      hint: "Nočná mikrofyzika – hmla a nízka oblačnosť sú zelenkasté, vysoké studené oblaky červené.",
    },
  },
  {
    id: "convection",
    wms: "msg_fes:rgb_convection",
    label: "Búrky",
    hint: "Zvýrazní silné búrkové oblaky (žlté a oranžové odtiene). Najlepší cez deň.",
    stepMin: 15,
    lagMin: 25,
  },
  {
    id: "airmass",
    wms: "msg_fes:rgb_airmass",
    label: "Vzduchové hmoty",
    hint: "Airmass – teplý a studený vzduch, prúdenie a fronty. Najviac povie na výreze Európa.",
    stepMin: 15,
    lagMin: 25,
  },
];

type Box = { south: number; west: number; north: number; east: number };

/** Výrez snímky (s okrajom), počiatočný pohľad a okresy pre každú krajinu. */
export const SATELLITE_REGIONS: Record<CountryCode, { bounds: Box; view: Box; districts: string }> =
  {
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

/** Výrez „Slovensko a okolie“: širšia snímka, aby vyplnila aj široký rámik na počítači. */
export const SATELLITE_REGION_WIDE: Box = { south: 44.0, west: 8.5, north: 53.0, east: 29.5 };
/** Výrez „Európa“: od Británie po Čierne more, od Stredomoria po Baltské more. */
export const SATELLITE_EUROPE: Box = { south: 33.0, west: -14.0, north: 61.0, east: 44.0 };
export const SATELLITE_EUROPE_VIEW: Box = { south: 38.0, west: -2.0, north: 56.5, east: 34.0 };
/** Čo má byť vo výreze „Slovensko a okolie“ určite vidieť (zhodné s radarom). */
export const SATELLITE_REGION_VIEW: Box = { south: 46.15, west: 13.75, north: 50.6, east: 23.7 };

const R = 6378137;
const mercX = (lon: number) => (lon * Math.PI * R) / 180;
const mercY = (lat: number) => R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

/** Výška slnka nad obzorom v stupňoch (približný výpočet NOAA). */
export function sunElevation(time: number, lat: number, lon: number): number {
  const d = (time - Date.UTC(2000, 0, 1, 12)) / 86_400_000;
  const g = ((357.529 + 0.98560028 * d) * Math.PI) / 180;
  const q = 280.459 + 0.98564736 * d;
  const L = ((q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * Math.PI) / 180;
  const e = ((23.439 - 0.00000036 * d) * Math.PI) / 180;
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = ((gmst * 15 + lon) * Math.PI) / 180 - ra;
  const phi = (lat * Math.PI) / 180;
  return (
    (Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha)) *
      180) /
    Math.PI
  );
}

/** Zdroj snímok, ktorý sa práve použije (denná alebo nočná verzia vrstvy). */
export function activeSource(
  layer: SatelliteLayer,
  lat: number,
  lon: number,
  now = Date.now(),
): SatelliteLayer & { isNight: boolean } {
  // denná mikrofyzika potrebuje slnko aspoň trochu nad obzorom
  if (layer.night && sunElevation(now, lat, lon) < 5) {
    return { ...layer, ...layer.night, isNight: true };
  }
  return { ...layer, isNight: false };
}

/** Adresa malého GetCapabilities jednej vrstvy (obsahuje čas najnovšej snímky). */
export function latestTimeUrl(wms: string): string {
  const [ns, name] = wms.split(":");
  return `https://view.eumetsat.int/geoserver/${ns}/${name}/ows?service=WMS&version=1.3.0&request=GetCapabilities`;
}

/** Čas najnovšej snímky z GetCapabilities (atribút default dimenzie time). */
export function parseLatestTime(xml: string): number | null {
  const m = xml.match(/<Dimension[^>]*name="time"[^>]*default="([^"]+)"/);
  const t = m ? Date.parse(m[1]!) : NaN;
  return Number.isFinite(t) ? t : null;
}

/**
 * Časy snímok (najstarší prvý) za posledných `hours` hodín. Ak poznáme čas
 * najnovšej snímky (`latest`), animácia končí ním; inak odhadom podľa lagMin.
 */
export function satelliteTimes(
  layer: SatelliteLayer,
  hours = layer.hours ?? 2,
  now = Date.now(),
  latest?: number | null,
): number[] {
  const step = layer.stepMin * 60_000;
  const guess = Math.floor((now - layer.lagMin * 60_000) / step) * step;
  // nedôverujeme času z budúcnosti ani príliš starému (výpadok)
  const last =
    latest && latest <= now && now - latest < 3 * 3_600_000
      ? Math.floor(latest / step) * step
      : guess;
  const count = Math.round((hours * 60) / layer.stepMin) + 1;
  return Array.from({ length: count }, (_, i) => last - (count - 1 - i) * step);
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
