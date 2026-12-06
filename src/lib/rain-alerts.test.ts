import { describe, expect, it } from "vitest";
import { estimateShift, forecastArrival, type RadarField } from "./rain-alerts.server";

// rovnaká geometria ako v rain-alerts.server.ts
const MAX_LAT = 50.3;
const MIN_LON = 15.8;
const D_LAT = 0.04;
const D_LON = 0.06;
const ROWS = Math.round((50.3 - 47.2) / D_LAT);
const COLS = Math.round((23.4 - 15.8) / D_LON);

/** zvislý pás zrážok (35 dBZ) široký 4 bunky so stredom v stĺpci `col` */
function band(col: number, time: number): RadarField {
  const v = new Float32Array(ROWS * COLS);
  for (let r = 0; r < ROWS; r++)
    for (let c = col - 2; c < col + 2; c++) if (c >= 0 && c < COLS) v[r * COLS + c] = 35;
  return { v, time };
}

const lat = 48.6;
const lon = 17.8; // Piešťany
const pointCol = Math.floor((lon - MIN_LON) / D_LON);
void MAX_LAT;

describe("rain alerts – radar nowcast", () => {
  it("odhadne posun pásu zrážok", () => {
    const t = Date.UTC(2026, 11, 6, 12, 0);
    const older = band(60, t - 10 * 60_000);
    const newer = band(57, t);
    const s = estimateShift(older.v, newer.v, { r0: 0, r1: ROWS, c0: 0, c1: COLS });
    expect(s).toEqual({ dr: 0, dc: -3 });
  });

  it("predpovie príchod zrážok k bodu", () => {
    const t = Date.UTC(2026, 11, 6, 12, 0);
    // pás sa posúva o 3 bunky za 10 min na západ, okraj je 10 buniek východne od bodu
    const older = band(pointCol + 15, t - 10 * 60_000);
    const newer = band(pointCol + 12, t);
    const f = forecastArrival(older, newer, lat, lon, t + 5 * 60_000);
    expect(f).not.toBeNull();
    expect(f!.inMinutes).toBeGreaterThanOrEqual(15);
    expect(f!.inMinutes).toBeLessThanOrEqual(30);
  });

  it("neupozorní, ak sa zrážky vzďaľujú alebo už prší", () => {
    const t = Date.UTC(2026, 11, 6, 12, 0);
    const away = forecastArrival(band(pointCol + 6, t - 600_000), band(pointCol + 9, t), lat, lon, t);
    expect(away).toBeNull();
    const raining = forecastArrival(band(pointCol + 3, t - 600_000), band(pointCol, t), lat, lon, t);
    expect(raining).toBeNull();
  });
});
