import { describe, expect, it } from "vitest";
import { usableUpperBatch } from "./upper-temp-cache";
describe("upper-air forecast cache validity", () => {
  const time = "2026-11-07T15:00";
  const point = { hourly: { time: [time], temperature_850hPa: [3], temperature_700hPa: [-6], temperature_500hPa: [-21] } };
  it("retains a downloaded forecast that still covers all three levels", () => {
    expect(usableUpperBatch([point], 1, time)).toBe(true);
  });
  it("rejects a forecast outside its valid time range", () => {
    expect(usableUpperBatch([point], 1, "2026-11-10T15:00")).toBe(false);
  });
  it("rejects missing pressure temperatures and incomplete batches", () => {
    expect(usableUpperBatch([{ hourly: { ...point.hourly, temperature_500hPa: [null] } }], 1, time)).toBe(false);
    expect(usableUpperBatch([point], 2, time)).toBe(false);
  });
});