import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRadarFrames } from "./radar-frames";
import { loadRadarFrames, radarFramesResponse } from "./radar-frames.server";
import { resetServerCacheForTests } from "./server-cache";
import { listShmuFrames } from "./shmu-radar.server";

const NOW = Date.parse("2026-12-31T12:00:00Z");
const frame = (minutesAgo: number) => ({
  file: `f${minutesAgo}`,
  time: new Date(NOW - minutesAgo * 60_000).toISOString(),
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  resetServerCacheForTests();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("snímky v prehliadači", () => {
  it("krátke zlyhanie prekoná bez hlásenia výpadku", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("sieť"))
      .mockResolvedValueOnce(json({ frames: [] }))
      .mockResolvedValueOnce(json({ frames: [frame(5)] }));
    vi.stubGlobal("fetch", fetchMock);
    const result = fetchRadarFrames("/x");
    await vi.runAllTimersAsync();
    expect(await result).toEqual([frame(5)]);
    expect(fetchMock.mock.calls.map((c) => c[1].cache)).toEqual(["default", "reload", "reload"]);
  });
  it("skutočný výpadok ohlási až po všetkých pokusoch", async () => {
    const fetchMock = vi.fn(async () => json({ frames: [] }, 502));
    vi.stubGlobal("fetch", fetchMock);
    const result = fetchRadarFrames("/x").catch((e: Error) => e);
    await vi.runAllTimersAsync();
    expect(await result).toBeInstanceOf(Error);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

describe("snímky na serveri", () => {
  it("prázdny zoznam sa nikdy neuloží do cache", async () => {
    const empty = await radarFramesResponse("a", 45_000, async () => []);
    expect(empty.status).toBe(502);
    expect(empty.headers.get("cache-control")).toBe("no-store");
    const next = await radarFramesResponse("a", 45_000, async () => [frame(5)]);
    expect(((await next.json()) as { frames: unknown[] }).frames).toHaveLength(1);
  });
  it("pri zlyhaní zdroja vydá posledný dobrý zoznam, po hodine už chybu", async () => {
    await loadRadarFrames("b", 45_000, async () => [frame(5)]);
    vi.setSystemTime(NOW + 60_000);
    const down = async () => {
      throw new Error("výpadok");
    };
    expect(await loadRadarFrames("b", 45_000, down)).toEqual([frame(5)]);
    vi.setSystemTime(NOW + 70 * 60_000);
    await expect(loadRadarFrames("b", 45_000, down)).rejects.toThrow("výpadok");
  });
  it("včerajšie snímky sa nevydávajú za dnešné, keď dnešok zlyhá", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("/20261230/")
          ? new Response('<a href="T_PANV22_C_LZIB_20261230235500.hdf">')
          : new Response("", { status: 503 }),
      ),
    );
    await expect(listShmuFrames(8)).rejects.toThrow("503");
  });
  it("po polnoci, kým dnešný priečinok nevznikol, platia včerajšie", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("/20261230/")
          ? new Response('<a href="T_PANV22_C_LZIB_20261230235500.hdf">')
          : new Response("", { status: 404 }),
      ),
    );
    expect(await listShmuFrames(8)).toHaveLength(1);
  });
});
