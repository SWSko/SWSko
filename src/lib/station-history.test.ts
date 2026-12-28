import { describe, expect, it, vi, afterEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { snapshotStations } from "./station-history.server";
import { fetchShmuReadings } from "./shmu-current.server";
import { loadArchiveRain } from "./shmu-rain-archive.server";

vi.mock("./shmu-current.server", () => ({ fetchShmuReadings: vi.fn() }));
vi.mock("./shmu-rain-archive.server", () => ({ loadArchiveRain: vi.fn() }));
afterEach(() => vi.restoreAllMocks());

describe("priebežné dopĺňanie zrážok", () => {
  it("opraví zrážky aj bez aktuálnej teploty a zachová ostatné údaje zo všetkých strán histórie", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-17T22:10:00Z"));
    vi.mocked(fetchShmuReadings).mockResolvedValue([]);
    const rain = {
      station_id: "shmu-11800",
      station_name: "Malacky",
      measured_at: "2026-11-17T21:10:00Z",
      rain: 2,
    };
    vi.mocked(loadArchiveRain).mockResolvedValue([rain]);
    const writes: unknown[] = [];
    const existing = { ...rain, rain: 99, temp: 9.2, wind: 4.5, gust: 5.1, id: "existing" };
    const query = {
      select: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn(async (from: number) => ({
        error: null,
        data:
          from === 0
            ? Array.from({ length: 1000 }, (_, i) => ({ ...existing, station_id: `other-${i}` }))
            : [existing],
      })),
      upsert: vi.fn(async (rows: unknown) => {
        writes.push(rows);
        return { error: null };
      }),
    };
    const client = { from: vi.fn(() => query) } as unknown as SupabaseClient;
    expect(await snapshotStations(client)).toEqual({ stored: 0, rainIntervals: 1 });
    expect(loadArchiveRain).toHaveBeenCalledWith({
      from: "2026-11-17T20:10:00.000Z",
      to: "2026-11-17T22:10:00.000Z",
    });
    expect(query.range).toHaveBeenCalledWith(1000, 1999);
    // bez id/created_at: zmiešané sady kľúčov by v upserte vložili NULL do id
    const { id: _id, ...kept } = existing;
    expect(writes).toEqual([
      [{ ...kept, humidity: null, pressure: null, snow: null, wind_dir: null, rain: 2 }],
    ]);
  });

  it("riadky so starším meraním aj bez neho majú rovnaké stĺpce", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-17T22:10:00Z"));
    vi.mocked(fetchShmuReadings).mockResolvedValue([]);
    const base = { station_name: "X", measured_at: "2026-11-17T21:10:00Z", rain: 1 };
    vi.mocked(loadArchiveRain).mockResolvedValue([
      { ...base, station_id: "shmu-1" },
      { ...base, station_id: "shmu-2" },
    ]);
    const writes: Array<Record<string, unknown>[]> = [];
    const saved = {
      ...base,
      station_id: "shmu-1",
      temp: 3,
      id: 7,
      created_at: "2026-11-17T21:11:00Z",
    };
    const query = {
      select: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn(async () => ({ error: null, data: [saved] })),
      upsert: vi.fn(async (rows: Record<string, unknown>[]) => {
        writes.push(rows);
        return { error: null };
      }),
    };
    await snapshotStations({ from: vi.fn(() => query) } as unknown as SupabaseClient);
    const [a, b] = writes[0]!;
    expect(Object.keys(a!).sort()).toEqual(Object.keys(b!).sort());
    expect(a).not.toHaveProperty("id");
    expect(a!.temp).toBe(3);
    expect(b!.temp).toBeNull();
  });

  it("neprepíše časy pred začiatkom okna a chýbajúcu teplotu doplní z archívu", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-17T21:50:00Z"));
    vi.mocked(fetchShmuReadings).mockResolvedValue([]);
    const obs = { temp: 4.4, wind: 2, wind_dir: 180, humidity: 80, pressure: 990 };
    const base = { station_id: "shmu-1", station_name: "X", rain: 0, obs };
    vi.mocked(loadArchiveRain).mockResolvedValue([
      // archív vracia celú hodinu 19:00–20:00, okno sa začína o 19:50
      { ...base, measured_at: "2026-11-17T19:30:00.000Z" },
      { ...base, measured_at: "2026-11-17T19:50:00.000Z" },
      { ...base, measured_at: "2026-11-17T20:00:00.000Z" },
      { ...base, measured_at: "2026-11-17T20:10:00.000Z" },
    ]);
    const writes: Array<Record<string, unknown>[]> = [];
    const saved = { station_id: "shmu-1", measured_at: "2026-11-17T20:00:00+00:00", temp: 3 };
    const query = {
      select: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn(async () => ({ error: null, data: [saved] })),
      upsert: vi.fn(async (rows: Record<string, unknown>[]) => {
        writes.push(rows);
        return { error: null };
      }),
    };
    await snapshotStations({ from: vi.fn(() => query) } as unknown as SupabaseClient);
    expect(writes[0]!.map((r) => [r.measured_at, r.temp, r.pressure])).toEqual([
      ["2026-11-17T20:00:00.000Z", 3, 990],
      ["2026-11-17T20:10:00.000Z", 4.4, 990],
    ]);
  });
});
