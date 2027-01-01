import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gustTime, loadWindWindow, windowLabel, type WindHourPart } from "./wind-window";

const HOUR = 3_600_000;
const now = Date.parse("2027-01-02T11:20:00Z");
beforeEach(() => void vi.useFakeTimers({ now }));
afterEach(() => void vi.useRealTimers());

const gust = (stationId: string, value: number, time: string) => ({
  stationId,
  name: stationId,
  lat: 49,
  lon: 20,
  gust: value,
  time,
});
const load = async (
  hours: number,
  hour: (start: number, from: number) => Promise<WindHourPart>,
) => {
  const out = loadWindWindow({
    hours,
    signal: new AbortController().signal,
    onProgress: () => {},
    hour,
  });
  await vi.runAllTimersAsync();
  return out;
};

describe("nárazy za posledné hodiny", () => {
  it("pokryje celé obdobie aj cez polnoc a nechá najsilnejší náraz stanice", async () => {
    const starts: number[] = [];
    const r = await load(24, async (start, from) => {
      starts.push(start);
      expect(from).toBe(now - 24 * HOUR);
      const iso = new Date(start).toISOString();
      return {
        complete: true,
        stations: [gust("a", iso === "2027-01-01T21:00:00.000Z" ? 45.3 : 20, iso)],
      };
    });
    expect(starts).toHaveLength(25);
    expect(starts[0]).toBeLessThanOrEqual(now - 24 * HOUR);
    expect(r.stations).toEqual([gust("a", 45.3, "2027-01-01T21:00:00.000Z")]);
    expect(r.gaps).toBe(0);
  });

  it("neúplnú hodinu skúsi znova a trvalý výpadok nahlási", async () => {
    let tries = 0;
    const once = await load(6, async () => ({ complete: ++tries !== 2, stations: [] }));
    expect(once.gaps).toBe(0);
    expect(tries).toBe(8);
    const never = await load(6, async () => ({ complete: false, stations: [] }));
    expect(never.gaps).toBe(7);
  });

  it("dátum pri čase ukáže, len keď obdobie prechádza cez polnoc", () => {
    const long = { hours: 24, from: now - 24 * HOUR, to: now };
    const short = { hours: 6, from: now - 6 * HOUR, to: now };
    expect(windowLabel(long)).toMatch(/^1\.\s1\.\s12:20 – 2\.\s1\.\s12:20$/);
    expect(windowLabel(short)).toMatch(/^2\.\s1\.\s0?6:20 – 12:20$/);
    expect(gustTime("2027-01-01T21:52:00Z", long)).toMatch(/^1\.\s1\.\s22:52$/);
    expect(gustTime("2027-01-02T10:05:00Z", short)).toBe("11:05");
  });
});
