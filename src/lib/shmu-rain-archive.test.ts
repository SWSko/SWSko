import { describe, expect, it } from "vitest";
import { archiveRainSlots, archiveHours } from "./shmu-rain-archive";
import { sumPrecipRange } from "./precip-range";
describe("presná história zrážok SHMÚ", () => {
  const names = { 11800: { name: "Malacky" } };
  const minutes = Array.from({ length: 10 }, (_, i) => ({
    ind_kli: 11800,
    minuta: `2026-11-17T21:${String(i + 1).padStart(2, "0")}:00`,
    zra_uhrn: 0.2,
  }));
  it("obnoví interval z desiatich minút UTC bez dvojitého započítania", () => {
    const rows = archiveRainSlots([...minutes, minutes[0] ?? {}], names);
    expect(rows).toEqual([
      {
        station_id: "shmu-11800",
        station_name: "Malacky",
        measured_at: "2026-11-17T21:10:00.000Z",
        rain: 2,
        gust: null,
      },
    ]);
    expect(
      sumPrecipRange(rows, { from: "2026-11-17T21:00:00Z", to: "2026-11-17T21:10:00Z" }).complete,
    ).toEqual([{ id: "shmu-11800", name: "Malacky", mm: 2 }]);
  });
  it("chýbajúcu minútu ani chýbajúci senzor nenahradí nulou", () => {
    expect(archiveRainSlots(minutes.slice(1), names)).toEqual([]);
    expect(archiveRainSlots(minutes.slice(1), names, true)[0]).toMatchObject({
      rain: 1.8,
      minutes: 9,
    });
    expect(
      archiveRainSlots(
        minutes.map((r, i) => (i ? r : { ...r, zra_uhrn: null })),
        names,
      ),
    ).toEqual([]);
    expect(
      archiveRainSlots(
        minutes.map((r) => ({ ...r, zra_uhrn: 0 })),
        names,
      )[0]?.rain,
    ).toBe(0);
  });
  it("k desaťminútovke pridá najsilnejší minútový náraz", () => {
    const gusty = minutes.map((r, i) => ({
      ...r,
      vie_max_rych: i === 4 ? 12.3 : i === 7 ? null : 3,
    }));
    expect(archiveRainSlots(gusty, names)[0]?.gust).toBe(12.3);
  });
  it("k desaťminútovke pridá poslednú použiteľnú teplotu, vietor a tlak", () => {
    const rows = minutes.map((r, i) => ({
      ...r,
      t: i === 9 ? null : i,
      vie_pr_rych: 2,
      tlak: 990,
    }));
    expect(archiveRainSlots(rows, names)[0]?.obs).toEqual({
      temp: 8,
      wind: 2,
      wind_dir: null,
      humidity: null,
      pressure: 990,
    });
  });
  it("48-hodinové obdobie rozdelí na samostatné hodinové časti", () => {
    expect(archiveHours({ from: "2026-11-15T21:00:00Z", to: "2026-11-17T21:00:00Z" })).toHaveLength(
      48,
    );
  });
});
