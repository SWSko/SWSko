import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetServerCacheForTests } from "./server-cache";
import { fetchGustHour } from "./wind-day.server";

// posledná hodina 1. 1. 2027 slovenského času
const start = Date.parse("2027-01-01T22:00:00Z");
beforeEach(() => {
  resetServerCacheForTests();
  vi.useFakeTimers({ now: Date.parse("2027-01-02T10:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const row = (minuta: string, gust: number) => ({ ind_kli: 11931, minuta, vie_max_rych: gust });
const run = async (ok: boolean) => {
  const fetchMock = vi.fn(async () =>
    ok
      ? Response.json({
          data: [
            row("2027-01-01T21:59:00", 44),
            row("2027-01-01T22:30:00", 36),
            row("2027-01-01T22:31:00", 120),
            row("2027-01-01T23:04:00", 50),
          ],
        })
      : new Response("", { status: 503 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  const out = fetchGustHour(start);
  await vi.runAllTimersAsync();
  return { part: await out, calls: fetchMock.mock.calls.length };
};

describe("hodina nárazov pre dennú mapu", () => {
  it("berie len svoje minúty – nie náraz po polnoci ani chybu senzora", async () => {
    const { part } = await run(true);
    expect(part.complete).toBe(true);
    expect(part.stations.map((s) => [s.gust, s.time])).toEqual([[36, "2027-01-01T22:30:00.000Z"]]);
  });
  it("úplnú hodinu si zapamätá, neúplnú nie", async () => {
    expect((await run(false)).part).toEqual({ stations: [], complete: false });
    expect((await run(true)).part.complete).toBe(true);
    expect((await run(true)).calls).toBe(0);
  });
});
