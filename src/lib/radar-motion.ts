/**
 * Odhad smeru pohybu zrážok z radarových snímok (RainViewer).
 * Porovnáva dve po sebe idúce mozaiky radaru a hľadá posun zrážkového poľa
 * v okolí zadaného bodu (blokové porovnávanie / block matching).
 */

const ZOOM = 7;
const TILE = 256;
const BBOX = { minLat: 47.5, maxLat: 49.8, minLon: 16.6, maxLon: 22.8 };
/** polovica porovnávaného okna v px */
const WIN = 22;
/** maximálny hľadaný posun v px */
const MAX_SHIFT = 26;

export type RadarMotionField = {
  older: Float32Array;
  newer: Float32Array;
  width: number;
  height: number;
  /** pixelový počiatok mozaiky vo svetových súradniciach daného zoomu */
  originX: number;
  originY: number;
  minutes: number;
};

function lonToPx(lon: number): number {
  return ((lon + 180) / 360) * TILE * 2 ** ZOOM;
}

function latToPx(lat: number): number {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** ZOOM;
}

function loadTile(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function buildMosaic(
  host: string,
  path: string,
): Promise<{
  data: Float32Array;
  width: number;
  height: number;
  originX: number;
  originY: number;
} | null> {
  const x0 = Math.floor(lonToPx(BBOX.minLon) / TILE);
  const x1 = Math.floor(lonToPx(BBOX.maxLon) / TILE);
  const y0 = Math.floor(latToPx(BBOX.maxLat) / TILE);
  const y1 = Math.floor(latToPx(BBOX.minLat) / TILE);
  const cols = x1 - x0 + 1;
  const rows = y1 - y0 + 1;
  const width = cols * TILE;
  const height = rows * TILE;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  const jobs: Promise<void>[] = [];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const url = `${host}${path}/${TILE}/${ZOOM}/${tx}/${ty}/2/0_0.png`;
      jobs.push(
        loadTile(url).then((img) => {
          if (img) ctx.drawImage(img, (tx - x0) * TILE, (ty - y0) * TILE);
        }),
      );
    }
  }
  await Promise.all(jobs);

  let pixels: ImageData;
  try {
    pixels = ctx.getImageData(0, 0, width, height);
  } catch {
    return null; // tainted canvas (bez CORS)
  }
  const data = new Float32Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    const a = pixels.data[p + 3];
    if (!a) continue;
    // jas ako hrubá náhrada intenzity zrážok
    data[i] = ((pixels.data[p] + pixels.data[p + 1] + pixels.data[p + 2]) / 3) * (a / 255);
  }
  return { data, width, height, originX: x0 * TILE, originY: y0 * TILE };
}

type RainViewerMaps = {
  host: string;
  radar?: { past?: { time: number; path: string }[] };
};

/** Načíta dve radarové snímky (~20 min od seba) a pripraví pole na porovnanie. */
export async function fetchRadarMotionField(): Promise<RadarMotionField | null> {
  if (typeof document === "undefined") return null;
  try {
    const res = await fetch("https://api.rainviewer.com/public/weather-maps.json");
    if (!res.ok) return null;
    const maps = (await res.json()) as RainViewerMaps;
    const past = maps.radar?.past ?? [];
    if (past.length < 3) return null;
    const newerFrame = past[past.length - 1];
    const olderFrame = past[Math.max(0, past.length - 3)];
    const minutes = (newerFrame.time - olderFrame.time) / 60;
    if (minutes < 5) return null;

    const [older, newer] = await Promise.all([
      buildMosaic(maps.host, olderFrame.path),
      buildMosaic(maps.host, newerFrame.path),
    ]);
    if (!older || !newer) return null;

    return {
      older: older.data,
      newer: newer.data,
      width: newer.width,
      height: newer.height,
      originX: newer.originX,
      originY: newer.originY,
      minutes,
    };
  } catch {
    return null;
  }
}

export type RadarMotion = { bearing: number };

/** Pixelový posun zrážkového poľa v okolí bodu medzi dvoma snímkami. */
export function radarShiftAt(
  field: RadarMotionField,
  lat: number,
  lon: number,
): { dx: number; dy: number } | null {
  const cx = Math.round(lonToPx(lon) - field.originX);
  const cy = Math.round(latToPx(lat) - field.originY);
  const pad = WIN + MAX_SHIFT + 1;
  if (cx < pad || cy < pad || cx >= field.width - pad || cy >= field.height - pad) return null;

  // dosť zrážok v okne?
  let wet = 0;
  let sum = 0;
  for (let y = cy - WIN; y <= cy + WIN; y++) {
    for (let x = cx - WIN; x <= cx + WIN; x++) {
      const v = field.newer[y * field.width + x];
      if (v > 8) wet++;
      sum += v;
    }
  }
  if (wet < 40 || sum <= 0) return null;

  let bestScore = Infinity;
  let bestDx = 0;
  let bestDy = 0;
  let secondBest = Infinity;
  const step = 2;
  for (let dy = -MAX_SHIFT; dy <= MAX_SHIFT; dy += step) {
    for (let dx = -MAX_SHIFT; dx <= MAX_SHIFT; dx += step) {
      let diff = 0;
      for (let y = -WIN; y <= WIN; y += 2) {
        const rowNew = (cy + y) * field.width + cx;
        const rowOld = (cy + y - dy) * field.width + cx - dx;
        for (let x = -WIN; x <= WIN; x += 2) {
          const d = field.newer[rowNew + x] - field.older[rowOld + x];
          diff += d * d;
        }
      }
      if (diff < bestScore) {
        secondBest = bestScore;
        bestScore = diff;
        bestDx = dx;
        bestDy = dy;
      } else if (diff < secondBest) {
        secondBest = diff;
      }
    }
  }

  if (Math.hypot(bestDx, bestDy) < 2) return null; // stojace pole
  if (!(bestScore < secondBest * 0.999)) return null;
  return { dx: bestDx, dy: bestDy };
}

/**
 * Nájde posun zrážkového poľa v okolí bodu a prepočíta ho na smer (0 = sever).
 * Vracia null, ak je v okolí málo zrážok alebo sa posun nedá spoľahlivo určiť.
 */
export function radarMotionAt(
  field: RadarMotionField,
  lat: number,
  lon: number,
): RadarMotion | null {
  const shift = radarShiftAt(field, lat, lon);
  if (!shift) return null;
  // dx = na východ, dy = na juh (pixelové súradnice)
  const bearing = ((Math.atan2(shift.dx, -shift.dy) * 180) / Math.PI + 360) % 360;
  return { bearing };
}

export type RadarDrift = {
  /** posun poľa za minútu v stupňoch */
  dLatPerMin: number;
  dLonPerMin: number;
  /** smer pohybu (0 = na sever) a rýchlosť v km/h */
  bearing: number;
  speedKmh: number;
};

/**
 * Priemerný posun celého zrážkového poľa nad Slovenskom.
 * Slúži na jednoduchú extrapoláciu radaru (nowcast do +60 minút).
 */
export function radarDrift(field: RadarMotionField): RadarDrift | null {
  const samples: { dx: number; dy: number; lat: number }[] = [];
  for (let lat = 47.9; lat <= 49.5; lat += 0.4) {
    for (let lon = 17.0; lon <= 22.3; lon += 0.6) {
      const s = radarShiftAt(field, lat, lon);
      if (s) samples.push({ ...s, lat });
    }
  }
  if (samples.length < 3 || !field.minutes) return null;

  const dx = samples.reduce((a, s) => a + s.dx, 0) / samples.length;
  const dy = samples.reduce((a, s) => a + s.dy, 0) / samples.length;
  const lat = samples.reduce((a, s) => a + s.lat, 0) / samples.length;

  const degPerPx = 360 / (TILE * 2 ** ZOOM);
  const dLon = dx * degPerPx;
  const dLat = -dy * degPerPx * Math.cos((lat * Math.PI) / 180);

  const km = Math.hypot(dLon * 111.32 * Math.cos((lat * Math.PI) / 180), dLat * 111.32);
  return {
    dLatPerMin: dLat / field.minutes,
    dLonPerMin: dLon / field.minutes,
    bearing: ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360,
    speedKmh: (km / field.minutes) * 60,
  };
}


/** Priemerná intenzita radarového echa v okolí bodu (0 = sucho). */
export function radarIntensityAt(field: RadarMotionField, lat: number, lon: number): number {
  const cx = Math.round(lonToPx(lon) - field.originX);
  const cy = Math.round(latToPx(lat) - field.originY);
  const pad = WIN + MAX_SHIFT + 1;
  if (cx < pad || cy < pad || cx >= field.width - pad || cy >= field.height - pad) return 0;
  let sum = 0;
  let n = 0;
  for (let y = cy - WIN; y <= cy + WIN; y += 2) {
    for (let x = cx - WIN; x <= cx + WIN; x += 2) {
      sum += field.newer[y * field.width + x];
      n++;
    }
  }
  return n ? sum / n : 0;
}
