import { describe, expect, it } from "vitest";
import {
  isOfficialPrecipLabel,
  officialPrecipHours,
  parseBratislavaInput,
  sumPrecipRange,
  sumPrecipRangeTolerant,
  validatePrecipRange,
} from "./precip-range";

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
  it("pre obrázok znesie najviac 1 % chýbajúcich minút", () => {
    const day = { from: "2026-12-20T18:00:00Z", to: "2026-12-21T18:00:00Z" };
    const rows = (id: string, missing: number) =>
      Array.from({ length: 144 }, (_, i) => ({
        station_id: id,
        station_name: id,
        measured_at: new Date(Date.parse(day.from) + (i + 1) * 600_000).toISOString(),
        rain: 0.1,
        minutes: i < missing ? 9 : 10,
      }));
    const data = [...rows("a", 0), ...rows("b", 14), ...rows("c", 15), ...rows("d", 0).slice(2)];
    const { complete, incomplete } = sumPrecipRangeTolerant(data, day);
    expect(complete.map((s) => [s.id, s.mm])).toEqual([
      ["a", 14.4],
      ["b", 14.4],
    ]);
    expect(incomplete).toBe(2);
  });
  it("rozpozná obdobie s oficiálnym úhrnom SHMÚ", () => {
    const to = "2026-12-21T18:00:00Z";
    expect(officialPrecipHours({ from: "2026-12-20T18:00:00Z", to })).toBe(24);
    expect(officialPrecipHours({ from: "2026-12-21T16:00:00Z", to })).toBeNull();
    expect(
      officialPrecipHours({ from: "2026-12-20T18:10:00Z", to: "2026-12-21T18:10:00Z" }),
    ).toBeNull();
  });
  it("oficiálny úhrn prijme len so správnym časom a dĺžkou", () => {
    const to = "2026-12-21T18:00:00Z";
    const label = "Úhrny zrážok za 24 hod. k dátumu a času 21.12.2026 19:00";
    expect(isOfficialPrecipLabel(label, 24, to)).toBe(true);
    expect(isOfficialPrecipLabel(label, 12, to)).toBe(false);
    expect(isOfficialPrecipLabel(label.replace("19:00", "20:00"), 24, to)).toBe(false);
    expect(isOfficialPrecipLabel(null, 24, to)).toBe(false);
  });
});
