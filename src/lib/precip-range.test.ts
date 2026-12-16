import { describe, expect, it } from "vitest";
import { parseBratislavaInput, validatePrecipRange, sumPrecipRange } from "./precip-range";

describe("úhrny Od–Do", () => {
  const range = { from: "2026-11-16T20:10:00Z", to: "2026-11-17T22:30:00Z" };
  const now = Date.parse("2026-11-18T00:00:00Z");
  it("interpretuje 21:10 a 23:30 v slovenskom čase", () => {
    expect(parseBratislavaInput("2026-11-16T21:10")).toBe("2026-11-16T20:10:00.000Z");
    expect(parseBratislavaInput("2026-11-17T23:30")).toBe("2026-11-17T22:30:00.000Z");
    expect(parseBratislavaInput("2026-07-01T21:10")).toBe("2026-07-01T19:10:00.000Z");
  });
  it("odmieta neexistujúci a nejednoznačný čas pri zmene času", () => {
    expect(parseBratislavaInput("2026-03-29T02:10")).toBeNull();
    expect(parseBratislavaInput("2026-10-25T02:10")).toBeNull();
  });
  it("vyžaduje kroky 10 minút, nie 21:15", () => {
    expect(validatePrecipRange(range, undefined, now)).toBeNull();
    expect(
      validatePrecipRange({ ...range, from: "2026-11-16T20:15:00Z" }, undefined, now),
    ).not.toBeNull();
  });
  it("povolí 48 hodín, nie 48 hodín a 10 minút", () => {
    expect(
      validatePrecipRange({ from: "2026-11-15T22:30:00Z", to: range.to }, undefined, now),
    ).toBeNull();
    expect(
      validatePrecipRange({ from: "2026-11-15T22:20:00Z", to: range.to }, undefined, now),
    ).not.toBeNull();
  });
  it("odmieta obrátené, budúce a nedostupné obdobie", () => {
    expect(validatePrecipRange({ from: range.to, to: range.from }, undefined, now)).not.toBeNull();
    expect(validatePrecipRange(range, undefined, Date.parse(range.from))).not.toBeNull();
    expect(
      validatePrecipRange(range, { oldest: range.from, newest: "2026-11-17T21:30:00Z" }, now),
    ).not.toBeNull();
  });
  it("sčíta interval (Od, Do] raz a vynechá neúplnú stanicu", () => {
    const short = { from: "2026-11-17T21:00:00Z", to: "2026-11-17T21:20:00Z" };
    const row = (id: string, time: string, rain: number | null) => ({
      station_id: id,
      station_name: id,
      measured_at: `2026-11-17T${time}:00Z`,
      rain,
    });
    expect(
      sumPrecipRange(
        [
          row("a", "21:00", 99),
          row("a", "21:10", 2),
          row("a", "21:10", 2),
          row("a", "21:20", 3),
          row("a", "21:30", 99),
          row("b", "21:10", 8),
          row("b", "21:20", null),
          row("c", "21:10", 0),
          row("c", "21:20", 0),
        ],
        short,
      ),
    ).toEqual({
      complete: [
        { id: "a", name: "a", mm: 5 },
        { id: "c", name: "c", mm: 0 },
      ],
      incomplete: 1,
    });
  });
});
