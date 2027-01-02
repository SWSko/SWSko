/**
 * Mriežka analýzy zrážok: výrez radarového kompozitu SHMÚ okolo Slovenska (bunka asi 660 m)
 * v Mercatorovej projekcii, teda priamo použiteľná na webovej mape.
 */
const SOURCE = { cols: 2270, rows: 1560, west: 13.599969, east: 23.800022 };
const SOURCE_LAT = { south: 46.0469, north: 50.7 };
const STEP = 2;
const X0 = 600;
const Y0 = 245;
export const RAIN_GRID = { cols: 744, rows: 444 };
const CELLS = RAIN_GRID.cols * RAIN_GRID.rows;

const merc = (lat: number) => Math.atanh(Math.sin((lat * Math.PI) / 180));
const unmerc = (y: number) => (Math.asin(Math.tanh(y)) * 180) / Math.PI;
const TOP = merc(SOURCE_LAT.north);
const SPAN = TOP - merc(SOURCE_LAT.south);

/** Poloha v mriežke (desatinné číslo stĺpca a riadka); stred bunky má .5. */
export function toCell(lat: number, lon: number): [number, number] {
  return [
    (((lon - SOURCE.west) / (SOURCE.east - SOURCE.west)) * SOURCE.cols - X0) / STEP,
    (((TOP - merc(lat)) / SPAN) * SOURCE.rows - Y0) / STEP,
  ];
}
export function fromCell(x: number, y: number): { lat: number; lon: number } {
  return {
    lat: unmerc(TOP - ((y * STEP + Y0) / SOURCE.rows) * SPAN),
    lon: SOURCE.west + ((x * STEP + X0) / SOURCE.cols) * (SOURCE.east - SOURCE.west),
  };
}
const nw = fromCell(0, 0);
const se = fromCell(RAIN_GRID.cols, RAIN_GRID.rows);
export const RAIN_BOUNDS = { north: nw.lat, west: nw.lon, south: se.lat, east: se.lon };

/** Priemer z buniek radaru [mm]; `null`, ak má snímok iné rozmery, než poznáme. */
export function shrinkRadar(raw: ArrayLike<number>, cols: number, rows: number) {
  if (cols !== SOURCE.cols || rows !== SOURCE.rows) return null;
  const out = new Float32Array(CELLS);
  for (let y = 0; y < RAIN_GRID.rows; y++)
    for (let x = 0; x < RAIN_GRID.cols; x++) {
      let sum = 0;
      let n = 0;
      for (let j = 0; j < STEP; j++)
        for (let i = 0; i < STEP; i++) {
          const v = raw[(Y0 + y * STEP + j) * cols + X0 + x * STEP + i]!;
          if (v === -2) continue; // mimo dosahu radarov
          n++;
          if (v > 0) sum += v;
        }
      out[y * RAIN_GRID.cols + x] = n ? sum / n : 0;
    }
  return out;
}

/* Zápis ako text: jeden znak = logaritmická trieda úhrnu, číslo za ním = počet opakovaní. */
const SCALE = 10;
const FIRST = 58;
const LAST = 126 - FIRST;
const CLASS_MM = Array.from({ length: LAST + 1 }, (_, q) => (10 ** (q / SCALE) - 1) / 10);

export function encodeRain(grid: ArrayLike<number>): string {
  // pod 0,05 mm je len šum, ktorý by súbor zbytočne zväčšil
  const cls = (v: number) =>
    v < 0.05 ? 0 : Math.min(LAST, Math.round(SCALE * Math.log10(1 + 10 * v)));
  let out = "";
  for (let i = 0; i < grid.length;) {
    const q = cls(grid[i]!);
    let n = 1;
    while (i + n < grid.length && cls(grid[i + n]!) === q) n++;
    out += String.fromCharCode(FIRST + q) + (n > 1 ? n : "");
    i += n;
  }
  return out;
}
export function decodeRain(text: string): Float32Array {
  const out = new Float32Array(CELLS);
  let at = 0;
  for (const m of text.matchAll(/([:-~])(\d*)/g)) {
    const n = Number(m[2] || 1);
    out.fill(CLASS_MM[m[1]!.charCodeAt(0) - FIRST]!, at, at + n);
    at += n;
  }
  return out;
}

/** Stupnica rovnaká ako na mapách SHMÚ: od koľkých mm platí farba. */
export const RAIN_SCALE: { mm: number; color: string }[] = [
  { mm: 0.1, color: "#e1e1e1" },
  { mm: 0.5, color: "#bbbbbb" },
  { mm: 1, color: "#a5fdff" },
  { mm: 1.5, color: "#00feff" },
  { mm: 2, color: "#05beff" },
  { mm: 3, color: "#2d82ff" },
  { mm: 5, color: "#89ff8b" },
  { mm: 7, color: "#87e68b" },
  { mm: 10, color: "#54d77d" },
  { mm: 15, color: "#53aa02" },
  { mm: 20, color: "#027400" },
  { mm: 25, color: "#d5ff1d" },
  { mm: 30, color: "#faff2a" },
  { mm: 35, color: "#fee61d" },
  { mm: 40, color: "#fdac7e" },
  { mm: 45, color: "#ff5602" },
  { mm: 50, color: "#ff0100" },
  { mm: 60, color: "#c70200" },
  { mm: 70, color: "#a30000" },
  { mm: 100, color: "#740100" },
  { mm: 300, color: "#53017c" },
];
/** Farba (v poradí bajtov ABGR) pre každú desatinu milimetra; všetky hranice tried sú na desatiny. */
const COLORS = Uint32Array.from({ length: 3001 }, (_, tenths) => {
  const hex =
    RAIN_SCALE.filter(({ mm }) => Math.round(mm * 10) <= tenths).at(-1)?.color ?? "#ffffff";
  const rgb = Number.parseInt(hex.slice(1), 16);
  return (0xff000000 | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;
});

/** Hodnota medzi stredmi buniek [mm]. */
export function rainAt(values: Float32Array, x: number, y: number): number {
  const { cols, rows } = RAIN_GRID;
  const cx = Math.min(cols - 1, Math.max(0, x - 0.5));
  const cy = Math.min(rows - 1, Math.max(0, y - 0.5));
  const c = Math.min(cols - 2, Math.floor(cx));
  const r = Math.min(rows - 2, Math.floor(cy));
  const fx = cx - c;
  const fy = cy - r;
  const i = r * cols + c;
  return (
    (values[i]! * (1 - fx) + values[i + 1]! * fx) * (1 - fy) +
    (values[i + cols]! * (1 - fx) + values[i + cols + 1]! * fx) * fy
  );
}

/** Farebné plochy s ostrými hranicami tried; pod 0,1 mm je mapa biela ako na SHMÚ. */
export function paintRain(canvas: HTMLCanvasElement, values: Float32Array, zoom = 2) {
  const w = RAIN_GRID.cols * zoom;
  const h = RAIN_GRID.rows * zoom;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(w, h);
  const px = new Uint32Array(image.data.buffer);
  // ten istý výpočet ako `rainAt`, len sa riadok a stĺpec neráta pre každý bod znova
  const { cols, rows } = RAIN_GRID;
  const axis = (n: number, size: number) =>
    Array.from({ length: n }, (_, k) => {
      const at = Math.min(size - 1, Math.max(0, (k + 0.5) / zoom - 0.5));
      const cell = Math.min(size - 2, Math.floor(at));
      return { cell, f: at - cell };
    });
  const xs = axis(w, cols);
  const row = new Float64Array(cols);
  axis(h, rows).forEach(({ cell, f }, y) => {
    const i = cell * cols;
    for (let c = 0; c < cols; c++) row[c] = values[i + c]! * (1 - f) + values[i + c + cols]! * f;
    for (let x = 0; x < w; x++) {
      const at = xs[x]!;
      const v = row[at.cell]! * (1 - at.f) + row[at.cell + 1]! * at.f;
      px[y * w + x] = COLORS[Math.min(3000, Math.floor(v * 10))]!;
    }
  });
  ctx.putImageData(image, 0, 0);
}
