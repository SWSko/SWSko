import { describe, expect, it } from "vitest";
import {
  SATELLITE_LAYERS,
  SATELLITE_REGIONS,
  activeSource,
  parseLatestTime,
  satelliteImageUrl,
  satelliteTimes,
  sunElevation,
} from "./satellite";

describe("družica", () => {
  const ir = SATELLITE_LAYERS.find((l) => l.id === "ir")!;

  it("časy snímok sú zarovnané na krok a s oneskorením", () => {
    const now = Date.UTC(2026, 11, 6, 18, 27);
    const times = satelliteTimes(ir, 2, now);
    expect(times).toHaveLength(13);
    expect(new Date(times.at(-1)!).toISOString()).toBe("2026-12-06T18:00:00.000Z");
    expect(times[1]! - times[0]!).toBe(10 * 60_000);
  });

  it("URL obsahuje vrstvu, projekciu a čas", () => {
    const url = new URL(satelliteImageUrl(ir, Date.UTC(2026, 11, 6, 18, 0)));
    expect(url.searchParams.get("layers")).toBe("mtg_fd:ir105_hrfi");
    expect(url.searchParams.get("crs")).toBe("EPSG:3857");
    expect(url.searchParams.get("time")).toBe("2026-12-06T18:00:00Z");
  });

  it("pohľad každej krajiny leží vo výreze snímky", () => {
    for (const r of Object.values(SATELLITE_REGIONS)) {
      expect(r.view.south).toBeGreaterThan(r.bounds.south);
      expect(r.view.north).toBeLessThan(r.bounds.north);
      expect(r.view.west).toBeGreaterThan(r.bounds.west);
      expect(r.view.east).toBeLessThan(r.bounds.east);
    }
  });

  it("animácia končí najnovšou snímkou z EUMETSAT", () => {
    const now = Date.UTC(2026, 11, 7, 8, 11);
    const latest = Date.UTC(2026, 11, 7, 7, 50);
    const times = satelliteTimes(ir, 2, now, latest);
    expect(times.at(-1)).toBe(latest);
    // čas z budúcnosti ignorujeme – použije sa odhad
    expect(satelliteTimes(ir, 2, now, now + 600_000).at(-1)).toBe(Date.UTC(2026, 11, 7, 7, 50));
  });

  it("prečíta čas najnovšej snímky z GetCapabilities", () => {
    const xml =
      '<Layer><Dimension name="time" default="2026-12-07T08:00:00Z" units="ISO8601">x</Dimension></Layer>';
    expect(parseLatestTime(xml)).toBe(Date.UTC(2026, 11, 7, 8, 0));
    expect(parseLatestTime("<xml/>")).toBeNull();
  });

  it("mikrofyzika: cez deň rýchle skenovanie, v noci nočná verzia", () => {
    const mp = SATELLITE_LAYERS.find((l) => l.id === "microphysics")!;
    expect(sunElevation(Date.UTC(2026, 5, 21, 10, 0), 48.7, 19.7)).toBeGreaterThan(50);
    expect(sunElevation(Date.UTC(2026, 11, 7, 22, 0), 48.7, 19.7)).toBeLessThan(-30);
    const day = activeSource(mp, 48.7, 19.7, Date.UTC(2026, 11, 7, 11, 0));
    expect(day.wms).toBe("msg_rss:rgb_microphysics_nrt");
    expect(day.stepMin).toBe(5);
    const night = activeSource(mp, 48.7, 19.7, Date.UTC(2026, 11, 7, 22, 0));
    expect(night.isNight).toBe(true);
    expect(night.wms).toBe("mtg_fd:rgb_fog");
    expect(satelliteTimes(day, undefined, Date.UTC(2026, 11, 7, 11, 0))).toHaveLength(13);
  });
});
