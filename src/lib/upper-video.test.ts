import { describe, expect, it } from "vitest";
import { videoSequence } from "./upper-video";

const times = (steps: number[]) =>
  steps.map((h) => new Date(Date.UTC(2026, 11, 30) + h * 3_600_000).toISOString());

describe("videoSequence", () => {
  it("rovnomerný krok nechá bez opakovania", () => {
    expect(videoSequence(times([0, 3, 6, 9]), 1, 3)).toEqual([1, 2, 3]);
  });
  it("šesťhodinový krok podrží dvakrát dlhšie", () => {
    expect(videoSequence(times([138, 141, 144, 150, 156]), 0, 4)).toEqual([0, 1, 2, 2, 3, 3, 4]);
  });
  it("samé šesťhodinové kroky neopakuje", () => {
    expect(videoSequence(times([144, 150, 156]), 0, 2)).toEqual([0, 1, 2]);
  });
});
