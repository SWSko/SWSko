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
    const rain = { station_id: "shmu-11800", station_name: "Malacky", measured_at: "2026-11-17T21:10:00Z", rain: 2 };
    vi.mocked(loadArchiveRain).mockResolvedValue([rain]);
    const writes: unknown[] = [];
    const existing = { ...rain, rain: 99, temp: 9.2, wind: 4.5, gust: 5.1, id: "existing" };
    const query = {
      select: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(), lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn(async (from: number) => ({ error: null, data: from === 0
        ? Array.from({ length: 1000 }, (_, i) => ({ ...existing, station_id: `other-${i}` })) : [existing] })),
      upsert: vi.fn(async (rows: unknown) => { writes.push(rows); return { error: null }; }),
    };
    const client = { from: vi.fn(() => query) } as unknown as SupabaseClient;
    expect(await snapshotStations(client)).toEqual({ stored: 0, rainIntervals: 1 });
    expect(loadArchiveRain).toHaveBeenCalledWith({ from: "2026-11-17T20:10:00.000Z", to: "2026-11-17T22:10:00.000Z" });
    expect(query.range).toHaveBeenCalledWith(1000, 1999);
    expect(writes).toEqual([[{ ...existing, rain: 2 }]]);
  });
});