import { describe, expect, it } from "vitest";
import { isSnowReportActive, SNOW_WINDOW_HOURS } from "./snow";

describe("snow report retention", () => {
  const createdAt = "2026-11-25T20:00:00.000Z";
  it("retains snow for 24 hours, not the ordinary 45-minute window", () => {
    expect(SNOW_WINDOW_HOURS).toBe(24);
    expect(isSnowReportActive(createdAt, Date.parse("2026-11-25T21:00:00.000Z"))).toBe(true);
    expect(isSnowReportActive(createdAt, Date.parse("2026-11-26T19:59:59.999Z"))).toBe(true);
    expect(isSnowReportActive(createdAt, Date.parse("2026-11-26T20:00:00.000Z"))).toBe(false);
    expect(isSnowReportActive(createdAt, Date.parse("2026-11-26T21:00:00.000Z"))).toBe(false);
  });
});
