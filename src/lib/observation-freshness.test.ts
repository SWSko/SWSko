import { describe, expect, test } from "bun:test";
import { shmuFreshness } from "./observation-freshness";
import type { StationReading } from "./station-types";

const now = Date.parse("2026-11-06T07:42:00Z");
function reading(obsTime: string, source: StationReading["source"] = "SHMÚ"): StationReading {
  return { id: "shmu-11800", name: "Holíč", temp: -1.1, obsTime, source };
}

describe("SHMÚ observation freshness", () => {
  test("keeps documented SEC observation time even when the file is downloaded recently", () => {
    const result = shmuFreshness([reading("2026-11-06T07:38:00+01:00")], now);
    expect(result.ageMinutes).toBe(64);
    expect(result.stale).toBe(true);
  });
  test("fresh SHMÚ measurements clear the warning", () => {
    expect(shmuFreshness([reading("2026-11-06T08:38:00+01:00")], now).stale).toBe(false);
  });
  test("warns at 60 minutes, not 59", () => {
    expect(shmuFreshness([reading("2026-11-06T06:43:00Z")], now).stale).toBe(false);
    expect(shmuFreshness([reading("2026-11-06T06:42:00Z")], now).stale).toBe(true);
  });
  test("fresh METAR cannot conceal old SHMÚ measurements", () => {
    expect(shmuFreshness([reading("2026-11-06T05:42:00Z"), reading("2026-11-06T07:42:00Z", "METAR")], now).ageMinutes).toBe(120);
  });
  test("ignores invalid and far-future dates", () => {
    expect(shmuFreshness([reading("invalid"), reading("2026-11-07T07:42:00Z")], now).ageMinutes).toBeNull();
  });
});