import { describe, expect, it } from "vitest";
import { despeckle, estimateShift, forecastArrival, type RadarField } from "./rain-alerts.server";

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
    const away = forecastArrival(
      band(pointCol + 6, t - 600_000),
      band(pointCol + 9, t),
      lat,
      lon,
      t,
    );
    expect(away).toBeNull();
    const raining = forecastArrival(
      band(pointCol + 3, t - 600_000),
      band(pointCol, t),
      lat,
      lon,
      t,
    );
    expect(raining).toBeNull();
  });

  it("odstráni osamotené body šumu, súvislé zrážky nechá", () => {
    const v = new Float32Array(ROWS * COLS);
    v[30 * COLS + 30] = 45; // osamotený bod
    for (let r = 40; r < 43; r++) for (let c = 40; c < 43; c++) v[r * COLS + c] = 30;
    const out = despeckle(v);
    expect(out[30 * COLS + 30]).toBe(0);
    expect(out[41 * COLS + 41]).toBe(30);
  });

  it("neupozorní na základe roztrúseného šumu", () => {
    const t = Date.UTC(2026, 11, 6, 18, 0);
    // pseudonáhodné osamotené body po celej mape v oboch snímkoch
    const noise = (seed: number) => {
      const v = new Float32Array(ROWS * COLS);
      let x = seed;
      for (let i = 0; i < 60; i++) {
        x = (x * 1103515245 + 12345) % 2147483648;
        v[x % (ROWS * COLS)] = 45;
      }
      return despeckle(v);
    };
    const f = forecastArrival(
      { v: noise(1), time: t - 600_000 },
      { v: noise(7), time: t },
      lat,
      lon,
      t,
    );
    expect(f).toBeNull();
  });

  it("neupozorní pri nereálne rýchlom posune", () => {
    const t = Date.UTC(2026, 11, 6, 12, 0);
    // 7 buniek (~31 km) za 10 min ≈ 190 km/h
    const f = forecastArrival(
      band(pointCol + 27, t - 600_000),
      band(pointCol + 20, t),
      lat,
      lon,
      t,
    );
    expect(f).toBeNull();
  });
});
