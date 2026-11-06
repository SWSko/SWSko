import { describe, it as test } from "node:test";
import { strict as assert } from "node:assert";
import { shmuFreshness } from "./observation-freshness";
import type { StationReading } from "./station-types";

const now = Date.parse("2026-11-06T07:42:00Z");
function reading(obsTime: string, source: StationReading["source"] = "SHMÚ"): StationReading {
  return { id: "shmu-11800", name: "Holíč", temp: -1.1, obsTime, source };
}

describe("SHMÚ observation freshness", () => {
  test("keeps documented SEC observation time even when the file is downloaded recently", () => {
    const result = shmuFreshness([reading("2026-11-06T07:38:00+01:00")], now);
    assert.equal(result.ageMinutes, 64);
    assert.equal(result.stale, true);
  });
  test("fresh SHMÚ measurements clear the warning", () => {
    assert.equal(shmuFreshness([reading("2026-11-06T08:38:00+01:00")], now).stale, false);
  });
  test("warns at 60 minutes, not 59", () => {
    assert.equal(shmuFreshness([reading("2026-11-06T06:43:00Z")], now).stale, false);
    assert.equal(shmuFreshness([reading("2026-11-06T06:42:00Z")], now).stale, true);
  });
  test("fresh METAR cannot conceal old SHMÚ measurements", () => {
    assert.equal(shmuFreshness([reading("2026-11-06T05:42:00Z"), reading("2026-11-06T07:42:00Z", "METAR")], now).ageMinutes, 120);
  });
  test("ignores invalid and far-future dates", () => {
    assert.equal(shmuFreshness([reading("invalid"), reading("2026-11-07T07:42:00Z")], now).ageMinutes, null);
  });
});