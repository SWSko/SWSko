import { describe, expect, it } from "vitest";
import type { StationReading } from "./station-types";
import { stationConfirms } from "./report-extend.server";

const NOW = Date.parse("2026-12-17T06:00:00Z");
const st = (p: Partial<StationReading>): StationReading => ({
  id: "x",
  name: "Sliač",
  temp: 1,
  obsTime: new Date(NOW - 10 * 60_000).toISOString(),
  lat: 48.64,
  lon: 19.14,
  source: "SHMÚ",
  ...p,
});

describe("potvrdenie hlásenia stanicou", () => {
  it("hmla trvá pri nízkej dohľadnosti najbližšej stanice", () => {
    const note = stationConfirms("Hmla", 48.65, 19.15, [st({ visibility: 300 })], NOW);
    expect(note).toBe("Stále platí – stanica Sliač: dohľadnosť 300 m");
  });

  it("hmla nepotvrdená pri dobrej dohľadnosti alebo ďalekej stanici", () => {
    expect(stationConfirms("Hmla", 48.65, 19.15, [st({ visibility: 8000 })], NOW)).toBeNull();
    expect(stationConfirms("Hmla", 49.2, 19.15, [st({ visibility: 300 })], NOW)).toBeNull();
  });

  it("rozhoduje najbližšia stanica s dohľadnosťou, staré meranie sa neberie", () => {
    const far = st({ name: "Zvolen", lat: 48.58, lon: 19.13, visibility: 200 });
    const near = st({ visibility: 9000 });
    expect(stationConfirms("Hmla", 48.64, 19.14, [far, near], NOW)).toBeNull();
    const old = st({ visibility: 200, obsTime: new Date(NOW - 2 * 3600_000).toISOString() });
    expect(stationConfirms("Hmla", 48.64, 19.14, [old], NOW)).toBeNull();
  });

  it("poľadovica pri mraze a vlhku", () => {
    expect(
      stationConfirms("Poľadovica", 48.65, 19.15, [st({ temp: -1.5, humidity: 93 })], NOW),
    ).toContain("1,5 °C");
    expect(
      stationConfirms("Poľadovica", 48.65, 19.15, [st({ temp: 2, humidity: 99 })], NOW),
    ).toBeNull();
    expect(
      stationConfirms("Poľadovica", 48.65, 19.15, [st({ temp: -3, humidity: 60, rain: 0 })], NOW),
    ).toBeNull();
  });

  it("iné javy sa nepotvrdzujú", () => {
    expect(stationConfirms("Búrka", 48.65, 19.15, [st({ visibility: 100 })], NOW)).toBeNull();
  });
});
