import { describe, expect, it } from "vitest";
import { decodeStoryRadar, encodeStoryRadar, STORY_RADAR } from "@/lib/story-radar";
import { storySlots } from "@/lib/story-slots";
import { SHMU_STATION_MAP } from "@/lib/shmu-stations";
import {
  buildStory,
  frameOfMoment,
  momentAt,
  spreadLabels,
  stepHour,
  storyDataSchema,
  storyFrames,
  storyRangeError,
  storyView,
  type StoryKind,
  type StorySlot,
  type StoryStrike,
} from "@/lib/weather-story";

const MIN = 60_000;
const H = 60 * MIN;
const from = Date.parse("2026-12-31T06:00:00Z");
const ids = Object.keys(SHMU_STATION_MAP).slice(0, 12);
const [first, second] = ids as [string, string];

const empty = { gust: null, min: null, max: null, temp: null, rain: null };
function slots(hours: number, make: (i: number, id: string) => Partial<StorySlot>): StorySlot[] {
  return Array.from({ length: hours * 6 }, (_, i) =>
    ids.map((id) => ({
      ...empty,
      id: `shmu-${id}`,
      at: from + (i + 1) * 10 * MIN,
      ...make(i, id),
    })),
  ).flat();
}
const build = (kind: StoryKind, hours: number, list: StorySlot[], strikes?: StoryStrike[]) =>
  buildStory({
    kind,
    from: new Date(from).toISOString(),
    to: new Date(from + hours * H).toISOString(),
    slots: list,
    strikes,
    okresOf: () => "Poprad",
  });

describe("obdobie príbehu", () => {
  const now = from + 24 * H;
  const range = (kind: StoryKind, start: number, hours: number) =>
    storyRangeError(
      kind,
      { from: new Date(start).toISOString(), to: new Date(start + hours * H).toISOString() },
      now,
    );
  it("pustí 2 až 48 hodín, nie dlhšie ani kratšie", () => {
    expect(range("wind", from, 2)).toBeNull();
    expect(range("wind", from, 1)).not.toBeNull();
    expect(range("wind", from - 40 * H, 49)).not.toBeNull();
  });
  it("búrky len za posledných 48 hodín, ostatné 30 dní", () => {
    expect(range("storm", now - 60 * H, 6)).not.toBeNull();
    expect(range("wind", now - 60 * H, 6)).toBeNull();
    expect(range("wind", now - 31 * 24 * H, 6)).not.toBeNull();
  });
  it("snímok je najviac 73 a posledná je koniec obdobia", () => {
    for (const hours of [2, 6, 12, 24, 36, 48]) {
      const f = storyFrames(from, from + hours * H);
      expect(f.length).toBeLessThanOrEqual(73);
      expect(f.at(-1)).toBe(from + hours * H);
    }
  });
});

describe("posun po hodinách", () => {
  const start = new Date(from + 20 * MIN).toISOString();
  const times = Array.from({ length: 12 }, (_, i) =>
    new Date(from + (30 + i * 10) * MIN).toISOString(),
  );
  const at = (i: number) => (Date.parse(times[i]!) - from) / MIN;
  it("skáče na celé hodiny a zastaví sa na krajoch", () => {
    const data = { from: start, times };
    expect(at(stepHour(data, null, 1))).toBe(60);
    expect(at(stepHour(data, 4, 1))).toBe(120);
    expect(at(stepHour(data, 9, 1))).toBe(140);
    expect(at(stepHour(data, null, -1))).toBe(120);
    expect(at(stepHour(data, 9, -1))).toBe(60);
    expect(stepHour(data, 3, -1)).toBe(0);
  });
});

describe("skladanie príbehu", () => {
  it("zrážky: súčet snímok sedí s úhrnom a údaje prejdú kontrolou", () => {
    const s = build(
      "rain",
      6,
      slots(6, (_, id) => ({ rain: id === first ? 0.5 : 0 })),
    );
    expect(() => storyDataSchema.parse(s.data)).not.toThrow();
    expect(s.data.nums[0]!.value).toBe("18");
    const last = storyView(s.data, s.data.times.length - 1).dots;
    expect(Math.max(...last.map((d) => d.value))).toBeCloseTo(18, 5);
    expect(s.data.moments.map((m) => m.title)).toContain("Padlo už 10 mm");
  });
  it("sucho nemá vymyslené udalosti", () => {
    const s = build(
      "rain",
      6,
      slots(6, () => ({ rain: 0 })),
    );
    expect(s.lead).toContain("nenamerali");
    expect(s.data.moments).toEqual([]);
  });
  it("vietor: najsilnejší náraz má presný čas a správnu stanicu", () => {
    const at = from + 2 * H + 3 * MIN;
    const s = build(
      "wind",
      6,
      slots(6, (i, id) => ({
        gust: id === second && i === 12 ? [30, at] : [5, from + (i + 1) * 10 * MIN],
      })),
    );
    expect(s.data.nums.some((n) => n.value === "108")).toBe(true);
    const m = s.data.moments.find((x) => Date.parse(x.at) === at);
    expect(m).toBeDefined();
    const frame = frameOfMoment(s.data, m!.at);
    expect(s.data.moments[momentAt(s.data, frame)]).toBe(m);
  });
  it("vietor: okres bez stanice dostane odhad z okolia, vlastné meranie má prednosť", () => {
    const station = (id: string, okres: string, lat: number, lon: number, v: number) => ({
      id,
      name: id,
      lat,
      lon,
      okres,
      mountain: false,
      values: [v, v],
    });
    const base = build(
      "wind",
      6,
      slots(6, () => ({ gust: [20, from + H] })),
    ).data;
    // Ružomberok nemá stanicu, jeho susedia namerali 80 km/h; v Brezne namerali len 20
    const view = storyView(
      {
        ...base,
        times: base.times.slice(0, 2),
        stations: [
          station("a", "Martin", 49.06, 18.92, 80),
          station("b", "Liptovský Mikuláš", 49.08, 19.62, 80),
          station("c", "Dolný Kubín", 49.21, 19.3, 80),
          station("d", "Brezno", 48.8, 19.64, 20),
        ],
      },
      1,
    );
    expect(view.fills["Ružomberok"]).toBe(view.fills["Martin"]);
    expect(view.fills["Brezno"]).toBeUndefined();
    expect(view.note).toBe("silný vietor nameraný v 3 okresoch");
  });
  it("teploty: viac dní má vlastný názov a zimná mapa ukazuje najnižšie hodnoty", () => {
    const s = build(
      "temp",
      30,
      slots(30, (i) => {
        const v = i < 90 ? -2 : 4;
        const at = from + (i + 1) * 10 * MIN;
        return { temp: v, min: [v, at], max: [v, at] };
      }),
    );
    expect(s.title).toBe("Ako sa menili teploty");
    const view = storyView(s.data, null);
    expect(view.note).toContain("najnižšie");
    expect(view.dots.every((d) => d.value === -2)).toBe(true);
  });
  it("búrky: spočíta blesky podľa okresov", () => {
    const strikes = Array.from({ length: 30 }, (_, i) => ({
      at: from + (i + 1) * 5 * MIN,
      lat: 49.05,
      lon: 20.3,
      okres: "Poprad",
    }));
    const s = build("storm", 6, [], strikes);
    expect(() => storyDataSchema.parse(s.data)).not.toThrow();
    expect(s.data.nums[0]!.value).toBe("30");
    expect(storyView(s.data, null).note).toBe("30 bleskov, 1 okres");
  });
});

describe("zhustenie minútových meraní", () => {
  const row = (minuta: string, extra: object) =>
    ({ ind_kli: Number(first), minuta, ...extra }) as never;
  it("tú istú minútu nezapočíta dvakrát a zahodí nezmysly", () => {
    const out = storySlots(
      [
        row("2026-12-31T06:01:00", { zra_uhrn: 0.2, vie_max_rych: 12 }),
        row("2026-12-31T06:01:00", { zra_uhrn: 0.2, vie_max_rych: 12 }),
        row("2026-12-31T06:04:00", { zra_uhrn: 99, vie_max_rych: 250 }),
        row("2026-12-31T06:10:00", { zra_uhrn: 0.1, vie_max_rych: 9 }),
        row("2026-12-31T06:11:00", { zra_uhrn: 0.4, vie_max_rych: 3 }),
      ],
      from,
      from + H,
    );
    expect(out.map((s) => s.rain)).toEqual([0.3, 0.4]);
    expect(out[0]!.gust).toEqual([12, from + MIN]);
  });
});

describe("radar v príbehu", () => {
  it("po zápise a prečítaní ostane na svojom mieste", () => {
    const { north, south, west, east, rows, cols } = STORY_RADAR;
    const lat = north - ((north - south) * 10.5) / rows;
    const lon = west + ((east - west) * 20.5) / cols;
    const cells = decodeStoryRadar(
      encodeStoryRadar({ rows: 1, cols: 1, lats: [lat], lons: [lon], dbz: [40] }),
    );
    expect(cells[10 * cols + 20]).toBe(8);
    expect(cells.reduce((a, b) => a + (b ? 1 : 0), 0)).toBe(1);
  });
});

it("popisy sa neprekrývajú", () => {
  const out = spreadLabels(
    [
      { x: 0, y: 0 },
      { x: 10, y: 5 },
      { x: 100, y: 0 },
    ],
    { x: 50, y: 30 },
    9,
  );
  expect(out.map((p) => p.x)).toEqual([0, 100]);
});
