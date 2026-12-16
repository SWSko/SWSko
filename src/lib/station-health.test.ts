import { describe, expect, it } from "vitest";
import { stationStatus, summarizeHealth, type StationHealthRow } from "./station-health";

const NOW = Date.parse("2026-12-08T19:00:00Z");
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
const row = (patch: Partial<StationHealthRow>): StationHealthRow => ({
  country: "SK",
  station_id: "1",
  station_name: "A",
  last_at: ago(5),
  n24: 144,
  temp24: 144,
  ...patch,
});

describe("stav staníc", () => {
  it("semafor podľa veku posledného merania", () => {
    expect(stationStatus("SK", ago(10), NOW)).toBe("ok");
    expect(stationStatus("SK", ago(45), NOW)).toBe("late");
    expect(stationStatus("SK", ago(120), NOW)).toBe("down");
    // Poľsko zverejňuje raz za hodinu – dve hodiny staré meranie je ešte v poriadku
    expect(stationStatus("PL", ago(120), NOW)).toBe("ok");
  });

  it("zhrnie krajinu, výpadky, neúplné merania a mlčiace stanice z katalógu", () => {
    const out = summarizeHealth(
      [
        row({}),
        row({ station_id: "2", station_name: "B", last_at: ago(200), n24: 100 }),
        row({ station_id: "3", station_name: "C", n24: 72, temp24: 70 }),
        row({
          country: "CZ",
          station_id: "9",
          station_name: "Z",
          last_at: ago(1700),
          n24: 0,
          temp24: 0,
        }),
      ],
      NOW,
      {
        SK: [
          { id: "1", name: "A" },
          { id: "7", name: "Tichá" },
        ],
      },
    );
    const sk = out.find((c) => c.country === "SK")!;
    expect(sk).toMatchObject({ total: 3, ok: 2, late: 0, down: 1, silent: ["Tichá"] });
    expect(sk.problems.map((s) => s.name)).toEqual(["B"]);
    expect(sk.incomplete[0]).toMatchObject({ name: "C", coverage: 50, missingTemp: 2 });
    const cz = out.find((c) => c.country === "CZ")!;
    expect(cz).toMatchObject({ total: 1, ok: 0, down: 1 });
    expect(out.find((c) => c.country === "AT")!.total).toBe(0);
  });
});
