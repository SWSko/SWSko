import { describe, expect, it } from "vitest";
import { RADAR_REGION_BOUNDS, RADAR_REGION_CITIES, SHMU_BOUNDS } from "./radar-image";

describe("radar – Slovensko a okolie", () => {
  it("výrez leží vo vnútri kompozitu SHMÚ", () => {
    expect(RADAR_REGION_BOUNDS.south).toBeGreaterThanOrEqual(SHMU_BOUNDS.south);
    expect(RADAR_REGION_BOUNDS.north).toBeLessThanOrEqual(SHMU_BOUNDS.north);
    expect(RADAR_REGION_BOUNDS.west).toBeGreaterThanOrEqual(SHMU_BOUNDS.west);
    expect(RADAR_REGION_BOUNDS.east).toBeLessThanOrEqual(SHMU_BOUNDS.east);
  });

  it("všetky mestá sú vo výreze", () => {
    for (const c of RADAR_REGION_CITIES) {
      expect(c.lat).toBeGreaterThan(RADAR_REGION_BOUNDS.south);
      expect(c.lat).toBeLessThan(RADAR_REGION_BOUNDS.north);
      expect(c.lon).toBeGreaterThan(RADAR_REGION_BOUNDS.west);
      expect(c.lon).toBeLessThan(RADAR_REGION_BOUNDS.east);
    }
  });
});
