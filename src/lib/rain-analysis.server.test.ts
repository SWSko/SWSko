import { afterEach, expect, it, vi } from "vitest";
import { HOUR, RAIN_HOURS } from "./rain-analysis";

const store = vi.hoisted(() => ({
  isStored: vi.fn(async () => false),
  radarPublicUrl: (key: string) => `https://sklad.test/${key}`,
  storeRadarFile: vi.fn(async (_key: string, _data: Uint8Array, _type: string) => {}),
}));
vi.mock("@/lib/radar-store.server", () => store);
import { rainDay } from "./rain-analysis.server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const END = Date.UTC(2027, 0, 2, 12);
/** úložisko, v ktorom chýbajú dané hodiny */
const serve = (missing: number[] = []) => {
  const get = vi.fn(async (url: string) => {
    const m = /qpe\/(\d{4})(\d\d)(\d\d)\/(\d\d)_v2\.json$/.exec(url)!;
    const end = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!);
    return missing.includes(end)
      ? new Response("", { status: 404 })
      : new Response(JSON.stringify({ end, radar: "x", gauges: [] }));
  });
  vi.stubGlobal("fetch", get);
  return get;
};

it("spojí 24 hodín do jedného súboru od najstaršej po najnovšiu", async () => {
  serve();
  expect(await rainDay(END)).toBe("https://sklad.test/qpe/20270102/12_den_v2.json");
  const [key, data] = store.storeRadarFile.mock.calls[0]!;
  expect(key).toBe("qpe/20270102/12_den_v2.json");
  const hours = JSON.parse(new TextDecoder().decode(data)) as { end: number }[];
  expect(hours.map((h) => h.end)).toEqual(
    Array.from({ length: RAIN_HOURS }, (_, i) => END - (RAIN_HOURS - 1 - i) * HOUR),
  );
});
it("neúplný deň neuloží", async () => {
  serve([END - 6 * HOUR]);
  expect(await rainDay(END - HOUR)).toBeNull();
  const get = serve([END - 2 * HOUR]);
  expect(await rainDay(END - 2 * HOUR)).toBeNull();
  expect(get).toHaveBeenCalledTimes(1); // chýba najnovšia, ostatné sa nesťahujú
  expect(store.storeRadarFile).not.toHaveBeenCalled();
});
