import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchArchiveMinutes } from "@/lib/shmu-rain-archive.server";
import { loadStory } from "@/lib/story-load";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";
import type { StoryHour } from "@/lib/weather-story";

vi.mock("@/lib/geo-cache", () => ({
  loadGeo: async () => ({ type: "FeatureCollection", features: [] }),
}));
beforeEach(() => void vi.useFakeTimers({ now: Date.parse("2027-01-01T12:00:00Z") }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const start = Date.parse("2026-12-31T06:00:00Z");

describe("súbory SHMÚ", () => {
  const run = async (fail: (url: string, tries: number) => boolean) => {
    const tries = new Map<string, number>();
    vi.stubGlobal("fetch", async (url: string) => {
      const n = (tries.get(url) ?? 0) + 1;
      tries.set(url, n);
      return fail(url, n)
        ? new Response("", { status: 503 })
        : Response.json({ data: [{ ind_kli: 1, minuta: "x" }] });
    });
    const out = fetchArchiveMinutes(start);
    await vi.runAllTimersAsync();
    return { ...(await out), files: tries.size };
  };
  it("odmietnutý súbor skúsi znova a nič nechýba ani nie je dvakrát", async () => {
    const r = await run((url, tries) => tries === 1 && /[05]0-00\.json/.test(url));
    expect(r.failed).toBe(false);
    expect(r.minutes).toHaveLength(r.files);
  });
  it("keď SHMÚ odmieta všetko, hneď prestane", async () => {
    const r = await run(() => true);
    expect(r.gap).toBe(true);
    expect(r.files).toBe(4);
  });
  it("trvalý výpadok prizná", async () => {
    const r = await run((url) => url.includes("07-30-00"));
    expect(r.gap).toBe(true);
    expect(r.minutes).toHaveLength(r.files - 1);
  });
});

describe("načítanie príbehu", () => {
  const id = `shmu-${Object.keys(SHMU_STATION_MAP)[0]}`;
  const load = async (complete: (call: number) => boolean) => {
    let calls = 0;
    const hour = async (s: number): Promise<StoryHour> => ({
      slots: [
        { id, at: s + 600_000, gust: [20, s + 1], min: null, max: null, temp: null, rain: null },
      ],
      strikes: [],
      complete: s !== start || complete(++calls),
    });
    const out = loadStory({
      kind: "wind",
      from: new Date(start).toISOString(),
      to: new Date(start + 2 * 3_600_000).toISOString(),
      signal: new AbortController().signal,
      onProgress: () => {},
      hour,
      radarFiles: async () => [],
    });
    await vi.runAllTimersAsync();
    return (await out).gaps;
  };
  it("neúplnú hodinu si vypýta znova", async () => {
    expect(await load((call) => call === 2)).toBe(0);
  });
  it("keď sa nepodarí, upozorní na ňu", async () => {
    expect(await load(() => false)).toBe(1);
  });
});
