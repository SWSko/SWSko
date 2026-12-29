import { describe, expect, it } from "vitest";
import { isJobFailing } from "./job-stale";

const beat = Date.parse("2026-12-29T15:00:00Z");
const ago = (min: number) => new Date(beat - min * 60_000).toISOString();

describe("isJobFailing", () => {
  it("častej úlohe odpustí jeden neúspešný beh", () => {
    expect(isJobFailing("at-stations-poll", ago(0), [ago(0)])).toBe(false);
    expect(isJobFailing("at-stations-poll", ago(0), [ago(0), ago(300)])).toBe(false);
  });
  it("dva neúspešné behy po sebe hlási", () => {
    expect(isJobFailing("at-stations-poll", ago(0), [ago(0), ago(30)])).toBe(true);
  });
  it("po úspešnom behu už nehlási", () => {
    expect(isJobFailing("at-stations-poll", ago(0), [ago(30), ago(60)])).toBe(false);
  });
  it("dennej úlohe stačí jeden", () => {
    expect(isJobFailing("station-records-rebuild", ago(0), [ago(0)])).toBe(true);
  });
});
