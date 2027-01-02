import { describe, expect, it } from "vitest";
import {
  analyseRain,
  dayPeaks,
  gaugeTotalAt,
  HOUR,
  isEmptyHour,
  lastRainHour,
  rainPeaks,
  rainTotalAt,
  type RainHour,
} from "./rain-analysis";
import { neighbourLines } from "./rain-borders";
import { decodeRain, encodeRain, fromCell, rainAt, RAIN_GRID, toCell } from "./rain-grid";

const N = RAIN_GRID.cols * RAIN_GRID.rows;
const field = (v: number) => encodeRain(new Float32Array(N).fill(v));
/** pravidelná sieť staníc nad Slovenskom */
const gauges = (mm: (i: number) => number): RainHour["gauges"] =>
  Array.from({ length: 96 }, (_, i) => [
    `s${i}`,
    48.1 + (i % 8) * 0.17,
    17.4 + Math.floor(i / 8) * 0.4,
    mm(i),
  ]);
const at = (values: Float32Array, lat: number, lon: number) => rainAt(values, ...toCell(lat, lon));

describe("mriežka úhrnu zrážok", () => {
  it("prevedie polohu na bunku a späť", () => {
    const p = fromCell(...toCell(48.7, 19.1));
    expect(p.lat).toBeCloseTo(48.7, 6);
    expect(p.lon).toBeCloseTo(19.1, 6);
  });
  it("zapíše a prečíta hodnoty s presnosťou do 7 %", () => {
    const grid = new Float32Array(N);
    grid.set([0, 0, 0.3, 0.3, 2, 12.5, 80, 200]);
    const back = decodeRain(encodeRain(grid));
    expect(back.length).toBe(N);
    expect(back[0]).toBe(0);
    for (const i of [2, 4, 5, 6, 7]) expect(Math.abs(back[i]! / grid[i]! - 1)).toBeLessThan(0.08);
    expect(back[N - 1]).toBe(0);
  });
});

describe("analýza zrážok", () => {
  it("upraví radar podľa zrážkomerov a ďaleko od nich ho nechá tak", () => {
    const hours = [1, 2].map((h) => ({ end: h * HOUR, radar: field(1), gauges: gauges(() => 3) }));
    const a = analyseRain(hours);
    expect(a.gauges).toHaveLength(96);
    expect(a.gauges[0]!.totals).toEqual([3, 6]);
    expect(gaugeTotalAt(a.gauges[0]!, 1.5)).toBe(4.5);
    expect(gaugeTotalAt(a.gauges[0]!, 0)).toBe(0);
    expect(at(a.totals[1]!, 48.7, 19.4)).toBeCloseTo(6, 0);
    expect(at(a.totals[0]!, 48.7, 19.4)).toBeCloseTo(3, 0);
    expect(at(a.totals[1]!, 49.9, 16.4)).toBeCloseTo(2, 0);
  });
  it("úhrn v čase nikdy neklesá", () => {
    const hours = [0.5, 3, 0, 1].map((v, h) => ({
      end: (h + 1) * HOUR,
      radar: field(v),
      gauges: gauges((i) => (i % 5) * v * 0.4),
    }));
    const { totals } = analyseRain(hours);
    for (let h = 1; h < 4; h++)
      for (let i = 0; i < N; i += 97)
        expect(totals[h]![i]!).toBeGreaterThanOrEqual(totals[h - 1]![i]! - 1e-4);
  });
  it("vynechá zamrznutý zrážkomer", () => {
    const a = analyseRain([
      { end: HOUR, radar: field(8), gauges: gauges((i) => (i === 44 ? 0 : 10)) },
    ]);
    expect(a.gauges).toHaveLength(95);
  });
  it("bez radaru aj bez staníc v jednej hodine počíta ďalej", () => {
    const a = analyseRain([
      { end: HOUR, radar: null, gauges: gauges(() => 2) },
      { end: 2 * HOUR, radar: field(1), gauges: [] },
    ]);
    expect(a.missing).toEqual([HOUR]);
    expect(at(a.totals[0]!, 48.7, 19.4)).toBeCloseTo(2, 0);
    expect(at(a.totals[1]!, 48.7, 19.4)).toBeCloseTo(3, 0);
  });
  it("hodinu bez radaru aj staníc označí ako prázdnu", () => {
    expect(isEmptyHour({ end: HOUR, radar: null, gauges: [] })).toBe(true);
    expect(isEmptyHour({ end: HOUR, radar: null, gauges: gauges(() => 0) })).toBe(false);
    expect(isEmptyHour({ end: HOUR, radar: field(0), gauges: [] })).toBe(false);
  });
  it("medzi hodinami pribúda rovnomerne a nájde najvyššie miesto", () => {
    const grid = new Float32Array(N);
    const [x, y] = toCell(48.7, 19.4).map(Math.floor) as [number, number];
    for (let r = -6; r <= 6; r++)
      for (let c = -6; c <= 6; c++) grid[(y + r) * RAIN_GRID.cols + x + c] = 20;
    const a = analyseRain([{ end: HOUR, radar: encodeRain(grid), gauges: [] }]);
    expect(at(rainTotalAt(a, 0.5), 48.7, 19.4)).toBeCloseTo(at(a.totals[0]!, 48.7, 19.4) / 2, 3);
    expect(rainTotalAt(a, 0).every((v) => v === 0)).toBe(true);
    const peaks = rainPeaks(a.totals[0]!, () => "Brezno");
    expect(peaks).toHaveLength(1);
    expect(peaks[0]!.okres).toBe("Brezno");
    expect(rainPeaks(a.totals[0]!, () => "")).toHaveLength(0);
  });
  it("najvyššie úhrny berie zo zrážkomerov, pri ich výpadku z odhadu", () => {
    const hour = (end: number, list: RainHour["gauges"]) => ({
      end,
      radar: field(3),
      gauges: list,
    });
    const wet = gauges((i) => (i === 40 ? 9 : 3));
    const a = analyseRain([hour(HOUR, wet), hour(2 * HOUR, wet)]);
    const [top] = dayPeaks(a, 2, a.totals[1]!, () => "Brezno");
    expect(top).toMatchObject({ mm: 18, lat: wet[40]![1], lon: wet[40]![2] });
    const b = analyseRain([hour(HOUR, wet), hour(2 * HOUR, [])]);
    expect(b.measured).toBe(false);
    expect(dayPeaks(b, 2, b.totals[1]!, () => "Brezno")[0]!.mm).not.toBe(9);
  });
  it("poslednú hodinu berie až 20 minút po jej konci", () => {
    expect(lastRainHour(10 * HOUR + 19 * 60_000)).toBe(9 * HOUR);
    expect(lastRainHour(10 * HOUR + 20 * 60_000)).toBe(10 * HOUR);
  });
});

it("hranica suseda sa pri Slovensku nekreslí druhýkrát", () => {
  const lines = (coordinates: number[][][]) => ({
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        properties: {},
        geometry: { type: "MultiLineString" as const, coordinates },
      },
    ],
  });
  const outline = lines([Array.from({ length: 21 }, (_, i) => [18 + i * 0.05, 49])]);
  const border = lines([
    [...Array.from({ length: 10 }, (_, i) => [18.1 + i * 0.05, 49.01]), [18.6, 49.2], [18.6, 49.5]],
  ]);
  const out = neighbourLines(border, outline).features[0]!.geometry.coordinates;
  expect(out).toHaveLength(1);
  expect(out[0]).toHaveLength(3);
});
