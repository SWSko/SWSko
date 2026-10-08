export type LatLon = [number, number];

export type IsobarLine = {
  value: number;
  points: LatLon[];
};

export type PressureCenter = {
  kind: "high" | "low";
  value: number;
  lat: number;
  lon: number;
};

export type FrontType = "cold" | "warm" | "occluded";

export type FrontLine = {
  type: FrontType;
  points: LatLon[];
  confidence: number;
};

export type SynopticFrame = {
  validTime: string;
  offsetHours: number;
  isobars: IsobarLine[];
  centers: PressureCenter[];
  fronts: FrontLine[];
};

export type SynopticData = {
  modelRun: string;
  generatedAt: string;
  source: "DWD ICON-EU via Open-Meteo" | "DWD ICON via Open-Meteo";
  frontsStatus?: "unavailable";
  gridResolutionDegrees?: number;
  frames: SynopticFrame[];
};

type PointHourly = {
  time: string[];
  pressure_msl: Array<number | null>;
  temperature_850hPa: Array<number | null>;
  relative_humidity_850hPa: Array<number | null>;
  wind_speed_850hPa: Array<number | null>;
  wind_direction_850hPa: Array<number | null>;
};

type PointResponse = { hourly?: PointHourly };
type Grid = number[][];
type Segment = [LatLon, LatLon];

const LATS = Array.from({ length: 12 }, (_, i) => 45 + i);
const LONS = Array.from({ length: 12 }, (_, i) => 8 + i * 1.5);
const CACHE_MS = 30 * 60_000;
let cached: { at: number; data: SynopticData } | null = null;
let inFlight: Promise<SynopticData> | null = null;

const finite = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const keyOf = ([lat, lon]: LatLon) => `${lat.toFixed(3)}:${lon.toFixed(3)}`;

function interpolate(a: number, b: number, level: number): number {
  if (a === b) return 0.5;
  return Math.max(0, Math.min(1, (level - a) / (b - a)));
}

function contourSegments(grid: Grid, level: number): Segment[] {
  const out: Segment[] = [];
  for (let r = 0; r < LATS.length - 1; r++) {
    for (let c = 0; c < LONS.length - 1; c++) {
      const values = [grid[r]?.[c], grid[r]?.[c + 1], grid[r + 1]?.[c + 1], grid[r + 1]?.[c]];
      if (!values.every(finite)) continue;
      const [nw, ne, se, sw] = values as number[];
      const edges: LatLon[] = [];
      const add = (a: number, b: number, p1: LatLon, p2: LatLon) => {
        if ((a < level && b >= level) || (a >= level && b < level)) {
          const t = interpolate(a, b, level);
          edges.push([p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]);
        }
      };
      const northWest: LatLon = [LATS[r], LONS[c]];
      const northEast: LatLon = [LATS[r], LONS[c + 1]];
      const southEast: LatLon = [LATS[r + 1], LONS[c + 1]];
      const southWest: LatLon = [LATS[r + 1], LONS[c]];
      add(nw, ne, northWest, northEast);
      add(ne, se, northEast, southEast);
      add(se, sw, southEast, southWest);
      add(sw, nw, southWest, northWest);
      if (edges.length === 2) out.push([edges[0], edges[1]]);
      if (edges.length === 4) {
        out.push([edges[0], edges[1]], [edges[2], edges[3]]);
      }
    }
  }
  return out;
}

function stitch(segments: Segment[]): LatLon[][] {
  const unused = [...segments];
  const lines: LatLon[][] = [];
  while (unused.length) {
    const first = unused.pop();
    if (!first) break;
    const line: LatLon[] = [first[0], first[1]];
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = unused.length - 1; i >= 0; i--) {
        const seg = unused[i];
        const start = keyOf(line[0]);
        const end = keyOf(line[line.length - 1]);
        const a = keyOf(seg[0]);
        const b = keyOf(seg[1]);
        if (a === end) line.push(seg[1]);
        else if (b === end) line.push(seg[0]);
        else if (b === start) line.unshift(seg[0]);
        else if (a === start) line.unshift(seg[1]);
        else continue;
        unused.splice(i, 1);
        changed = true;
      }
    }
    lines.push(line);
  }
  return lines;
}

function gridAt(points: PointResponse[], field: keyof Omit<PointHourly, "time">, timeIndex: number): Grid {
  return LATS.map((_, r) =>
    LONS.map((_, c) => {
      const value = points[r * LONS.length + c]?.hourly?.[field]?.[timeIndex];
      return finite(value) ? value : Number.NaN;
    }),
  );
}

function centers(pressure: Grid): PressureCenter[] {
  const candidates: PressureCenter[] = [];
  for (let r = 1; r < LATS.length - 1; r++) {
    for (let c = 1; c < LONS.length - 1; c++) {
      const value = pressure[r][c];
      if (!finite(value)) continue;
      const around: number[] = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (dr || dc) around.push(pressure[r + dr][c + dc]);
      }
      if (around.every((v) => finite(v) && value >= v)) candidates.push({ kind: "high", value, lat: LATS[r], lon: LONS[c] });
      if (around.every((v) => finite(v) && value <= v)) candidates.push({ kind: "low", value, lat: LATS[r], lon: LONS[c] });
    }
  }
  const all = pressure.flat().filter(finite);
  if (!all.length) return [];
  for (const kind of ["high", "low"] as const) {
    const target = kind === "high" ? Math.max(...all) : Math.min(...all);
    pressure.some((row, r) => row.some((value, c) => {
      if (value !== target) return false;
      candidates.push({ kind, value, lat: LATS[r], lon: LONS[c] });
      return true;
    }));
  }
  return candidates
    .sort((a, b) => (a.kind === "high" ? b.value - a.value : a.value - b.value))
    .filter((candidate, index, list) => list.findIndex((x) => x.kind === candidate.kind && Math.hypot((x.lat - candidate.lat) * 0.7, x.lon - candidate.lon) < 4) === index)
    .slice(0, 5)
    .map((x) => ({ ...x, value: Math.round(x.value) }));
}

function detectFronts(temp: Grid, humidity: Grid, windSpeed: Grid, windDirection: Grid, pressure: Grid): FrontLine[] {
  const typedSegments: Record<FrontType, Segment[]> = { cold: [], warm: [], occluded: [] };
  for (let level = -16; level <= 24; level += 2) {
    for (const segment of contourSegments(temp, level)) {
      const lat = (segment[0][0] + segment[1][0]) / 2;
      const lon = (segment[0][1] + segment[1][1]) / 2;
      const r = Math.max(1, Math.min(LATS.length - 2, Math.round(lat - LATS[0])));
      const c = Math.max(1, Math.min(LONS.length - 2, Math.round((lon - LONS[0]) / 1.5)));
      const dTdx = (temp[r][c + 1] - temp[r][c - 1]) / (3 * 75);
      const dTdy = (temp[r + 1][c] - temp[r - 1][c]) / 222;
      const gradient = Math.hypot(dTdx, dTdy) * 100;
      const rh = humidity[r][c];
      if (!finite(gradient) || gradient < 1.25 || !finite(rh) || rh < 68) continue;
      const speed = windSpeed[r][c];
      const direction = windDirection[r][c];
      if (!finite(speed) || !finite(direction)) continue;
      const radians = (direction * Math.PI) / 180;
      const u = -speed * Math.sin(radians);
      const v = -speed * Math.cos(radians);
      const advection = -(u * dTdx + v * dTdy);
      const p = pressure[r][c];
      const type: FrontType = rh >= 88 && finite(p) && p <= 1010 && gradient >= 1.8
        ? "occluded"
        : advection < 0
          ? "cold"
          : "warm";
      typedSegments[type].push(segment);
    }
  }
  const candidates = (Object.keys(typedSegments) as FrontType[]).flatMap((type) =>
    stitch(typedSegments[type])
      .filter((points) => points.length >= 4)
      .map((points) => ({ type, points, confidence: Math.min(0.95, 0.58 + points.length * 0.04) })),
  );
  const selected: FrontLine[] = [];
  for (const candidate of candidates.sort((a, b) => b.points.length - a.points.length)) {
    const middle = candidate.points[Math.floor(candidate.points.length / 2)];
    const overlaps = selected.some((front) => {
      const other = front.points[Math.floor(front.points.length / 2)];
      return Math.hypot((middle[0] - other[0]) * 0.7, middle[1] - other[1]) < 2.8;
    });
    if (!overlaps) selected.push(candidate);
    if (selected.length === 4) break;
  }
  return selected;
}

function buildFrame(points: PointResponse[], timeIndex: number, validTime: string, offsetHours: number): SynopticFrame {
  const pressure = gridAt(points, "pressure_msl", timeIndex);
  const temp = gridAt(points, "temperature_850hPa", timeIndex);
  const humidity = gridAt(points, "relative_humidity_850hPa", timeIndex);
  const windSpeed = gridAt(points, "wind_speed_850hPa", timeIndex);
  const windDirection = gridAt(points, "wind_direction_850hPa", timeIndex);
  const values = pressure.flat().filter(finite);
  const minLevel = Math.ceil(Math.min(...values) / 5) * 5;
  const maxLevel = Math.floor(Math.max(...values) / 5) * 5;
  const isobars: IsobarLine[] = [];
  for (let level = minLevel; level <= maxLevel; level += 5) {
    for (const line of stitch(contourSegments(pressure, level))) {
      if (line.length >= 2) isobars.push({ value: level, points: line });
    }
  }
  return {
    validTime,
    offsetHours,
    isobars,
    centers: centers(pressure),
    fronts: detectFronts(temp, humidity, windSpeed, windDirection, pressure),
  };
}

async function fetchSynopticData(): Promise<SynopticData> {
  const latitude = LATS.flatMap((lat) => LONS.map(() => lat)).join(",");
  const longitude = LATS.flatMap(() => LONS).join(",");
  const fields = "pressure_msl,temperature_850hPa,relative_humidity_850hPa,wind_speed_850hPa,wind_direction_850hPa";
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&hourly=${fields}&models=icon_eu&forecast_days=3&timezone=GMT&wind_speed_unit=kmh`;
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Synoptické dáta nie sú dostupné (${response.status}).`);
  const raw = (await response.json()) as PointResponse[] | PointResponse;
  const points = Array.isArray(raw) ? raw : [raw];
  if (points.length !== LATS.length * LONS.length) throw new Error("Synoptická mriežka je neúplná.");
  const times = points[0]?.hourly?.time ?? [];
  const now = Date.now();
  const first = times.findIndex((time) => new Date(`${time}Z`).getTime() >= now - 30 * 60_000);
  if (first < 0) throw new Error("Model neobsahuje aktuálny čas.");
  const indexes = Array.from({ length: 9 }, (_, i) => first + i * 3).filter((i) => i < times.length);
  const frames = indexes.map((index, i) => buildFrame(points, index, `${times[index]}Z`, i * 3));
  return {
    modelRun: times[0] ? `${times[0]}Z` : new Date().toISOString(),
    generatedAt: new Date().toISOString(),
    source: "DWD ICON-EU via Open-Meteo",
    frames,
  };
}

export function loadSynopticData(): Promise<SynopticData> {
  if (cached && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cached.data);
  if (inFlight) return inFlight;
  inFlight = fetchSynopticData()
    .then((data) => {
      cached = { at: Date.now(), data };
      return data;
    })
    .catch((error: unknown) => {
      if (cached) return cached.data;
      throw error;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
