import { describe, expect, it } from "vitest";
import { SATELLITE_LAYERS, SATELLITE_REGIONS, satelliteImageUrl, satelliteTimes } from "./satellite";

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
});
