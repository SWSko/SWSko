import { dbzColor } from "@/lib/dbz-colors";

/** Hrubá mriežka radaru uložená v príbehu (jedna bunka má asi 3,3 km). */
export const STORY_RADAR = {
  west: 16.8,
  east: 22.6,
  south: 47.7,
  north: 49.65,
  cols: 128,
  rows: 62,
};
const CELLS = STORY_RADAR.cols * STORY_RADAR.rows;
/** trieda = odrazivosť po 5 dBZ, 0 = sucho */
const STEP = 5;
const MAX_CLASS = 13;

type Grid = { cols: number; rows: number; lats: number[]; lons: number[]; dbz: ArrayLike<number> };

/** Zmenší radarovú mriežku a zapíše ju ako text „trieda + počet opakovaní“, napr. „A40C2A“. */
export function encodeStoryRadar(grid: Grid): string {
  const { west, east, south, north, cols, rows } = STORY_RADAR;
  const cells = new Uint8Array(CELLS);
  for (let r = 0; r < grid.rows; r++) {
    const y = Math.floor(((north - grid.lats[r]!) / (north - south)) * rows);
    if (y < 0 || y >= rows) continue;
    for (let c = 0; c < grid.cols; c++) {
      const dbz = grid.dbz[r * grid.cols + c]!;
      if (!dbz) continue;
      const x = Math.floor(((grid.lons[c]! - west) / (east - west)) * cols);
      if (x < 0 || x >= cols) continue;
      const level = Math.max(1, Math.min(MAX_CLASS, Math.round(dbz / STEP)));
      cells[y * cols + x] = Math.max(cells[y * cols + x]!, level);
    }
  }
  let out = "";
  for (let i = 0; i < CELLS;) {
    let n = 1;
    while (i + n < CELLS && cells[i + n] === cells[i]) n++;
    out += String.fromCharCode(65 + cells[i]!) + (n > 1 ? n : "");
    i += n;
  }
  return out;
}

export function decodeStoryRadar(text: string): Uint8Array {
  const cells = new Uint8Array(CELLS);
  let at = 0;
  for (const m of text.matchAll(/([A-N])(\d*)/g)) {
    const n = Number(m[2] || 1);
    cells.fill(m[1]!.charCodeAt(0) - 65, at, at + n);
    at += n;
    if (at >= CELLS) break;
  }
  return cells;
}

/** Body obrázka (RGBA) jednej snímky v rozlíšení mriežky. */
export function storyRadarPixels(text: string): Uint8ClampedArray<ArrayBuffer> {
  const cells = decodeStoryRadar(text);
  const px = new Uint8ClampedArray(new ArrayBuffer(CELLS * 4));
  cells.forEach((level, i) => {
    if (!level) return;
    px.set([...dbzColor(level * STEP), 215], i * 4);
  });
  return px;
}
