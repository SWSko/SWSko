import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  gustTime,
  loadWindDay,
  loadWindWindow,
  windowLabel,
  type WindHourPart,
} from "./wind-window";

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

  const day = async (key: string, complete: boolean) => {
    const starts: string[] = [];
    const stored = vi.fn(async () => [gust("a", 30, "z"), gust("b", 12, "z")]);
    const out = loadWindDay({
      day: key,
      signal: new AbortController().signal,
      onProgress: () => {},
      stored,
      hour: async (start) => {
        starts.push(new Date(start).toISOString());
        return { complete, stations: [gust("a", 45, "m")] };
      },
    });
    await vi.runAllTimersAsync();
    return { ...(await out), starts: [...new Set(starts)], stored };
  };
  it("deň má presne svoje hodiny aj v lete a pri zmene času, dnešok len po súčasnosť", async () => {
    const winter = await day("2027-01-01", true);
    expect([winter.starts[0], winter.starts.at(-1), winter.starts.length]).toEqual([
      "2026-12-31T23:00:00.000Z",
      "2027-01-01T22:00:00.000Z",
      24,
    ]);
    expect((await day("2026-07-01", true)).starts[0]).toBe("2026-06-30T22:00:00.000Z");
    expect((await day("2026-10-25", true)).starts).toHaveLength(25);
    expect((await day("2027-01-02", true)).starts.at(-1)).toBe("2027-01-02T11:00:00.000Z");
  });
  it("databáza dopĺňa denné maximá, len keď merania chýbajú", async () => {
    const full = await day("2027-01-01", true);
    expect(full.stored).not.toHaveBeenCalled();
    const gaps = await day("2027-01-01", false);
    expect(gaps.gaps).toBe(24);
    expect(gaps.stations.map((s) => [s.stationId, s.gust])).toEqual([
      ["a", 45],
      ["b", 12],
    ]);
  });
});
