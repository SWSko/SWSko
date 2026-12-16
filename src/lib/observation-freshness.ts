import type { StationReading } from "./station-types";

/** Assess measurement time, not download time; METAR is not SHMÚ source health. */
export function shmuFreshness(readings: StationReading[], now = Date.now()) {
  const times = readings
    .filter((reading) => reading.source === "SHMÚ")
    .map((reading) => Date.parse(reading.obsTime))
    .filter((time) => Number.isFinite(time) && time <= now + 5 * 60_000);
  const newest = times.length ? Math.max(...times) : null;
  const ageMinutes = newest === null ? null : Math.max(0, Math.floor((now - newest) / 60_000));
  return { newest, ageMinutes, stale: ageMinutes === null || ageMinutes >= 60 };
}
