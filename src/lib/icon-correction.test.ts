import { describe, expect, it } from "vitest";
import { correctDays, correctTemps, hourWeight, maxOffset } from "./icon-correction";

const day = "2026-06-10";
const times = Array.from({ length: 24 }, (_, h) => `${day}T${String(h).padStart(2, "0")}:00`);
const curve = times.map((_, h) => 10 + 10 * Math.max(0, 1 - Math.abs(h - 14) / 10));

describe("korekcia maxím ICON-EU", () => {
  it("slnečno +2, zamračené +1, medzi tým plynule", () => {
    expect(maxOffset(0)).toBe(2);
    expect(maxOffset(30)).toBe(2);
    expect(maxOffset(55)).toBeCloseTo(1.5);
    expect(maxOffset(80)).toBe(1);
    expect(maxOffset(100)).toBe(1);
  });
  it.each([
    [0, 22],
    [100, 21],
  ])("oblačnosť %i %% dá maximum %i °C a noc nezmení", (cloud, max) => {
    const clouds = times.map(() => cloud);
    const after = correctTemps(times, curve, clouds);
    expect(Math.max(...(after as number[]))).toBe(max);
    for (const h of [0, 3, 6, 7, 21, 23]) expect(after[h]).toBeCloseTo(curve[h]!, 1);
    const [d] = correctDays([{ date: day, tmax: 20.4, tmin: 10 }], times, curve, after);
    expect(d).toEqual({ date: day, tmax: Math.round((20.4 + max - 20) * 10) / 10, tmin: 10 });
  });
  it("maximum v noci (prechod frontu) nezvýši naslepo", () => {
    const front = times.map((_, h) => 20 - h);
    const after = correctTemps(
      times,
      front,
      times.map(() => 100),
    );
    expect(correctDays([{ date: day, tmax: 20 }], times, front, after)[0]!.tmax).toBe(20);
  });
  it("bez oblačnosti alebo hodín nechá pôvodné hodnoty", () => {
    const none = times.map(() => null);
    expect(correctTemps(times, [5, null], none).slice(0, 2)).toEqual([5, null]);
    const days = [{ date: "2026-06-20", tmax: 25 }];
    expect(correctDays(days, times, curve, curve)).toEqual(days);
  });
  it("prídavok cez deň neskáče", () => {
    for (let h = 1; h < 24; h++)
      expect(Math.abs(hourWeight(h) - hourWeight(h - 1))).toBeLessThanOrEqual(0.2001);
  });
});
