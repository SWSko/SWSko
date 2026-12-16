import { describe, expect, it, vi } from "vitest";
import { loadCountryExportStations } from "./country-export-stations";
import type { StationReading } from "./station-types";

describe("country export station sources", () => {
  const countries = ["CZ", "AT", "HU", "PL"] as const;
  const sources = { CZ: "ČHMÚ", AT: "GeoSphere", HU: "HungaroMet", PL: "IMGW" } as const;

  for (const country of countries) {
    it(`loads only ${country} stations for its image`, async () => {
      const loaders = {
        CZ: vi.fn(async () => ({ stations: [station("ČHMÚ")] })),
        AT: vi.fn(async () => ({ stations: [station("GeoSphere")] })),
        HU: vi.fn(async () => ({ stations: [station("HungaroMet")] })),
        PL: vi.fn(async () => ({ stations: [station("IMGW")] })),
      };
      const result = await loadCountryExportStations(country, loaders);
      expect(result[0]?.source).toBe(sources[country]);
      for (const other of countries) {
        expect(loaders[other]).toHaveBeenCalledTimes(other === country ? 1 : 0);
      }
    });
  }

  it("reuses stations already loaded by the selected country page", async () => {
    const loader = vi.fn(async () => ({ stations: [] }));
    const stations = [station("HungaroMet")];
    expect(
      await loadCountryExportStations(
        "HU",
        {
          CZ: loader,
          AT: loader,
          HU: loader,
          PL: loader,
        },
        stations,
      ),
    ).toBe(stations);
    expect(loader).not.toHaveBeenCalled();
  });
});

function station(source: StationReading["source"]): StationReading {
  return { id: source, name: source, source, temp: 10, obsTime: "2026-11-17T14:00:00Z", gust: 20 };
}
