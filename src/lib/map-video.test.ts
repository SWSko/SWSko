import { describe, expect, it, vi } from "vitest";
import {
  preferredVideoMime,
  rainTotals,
  steadyFrames,
  strikeVideoFrames,
  videoChunks,
  radarVideoFrames,
  stationVideoFrames,
  validateVideoRange,
  videoDimensions,
  type VideoFrame,
  type VideoHistoryRow,
  type VideoRange,
} from "./map-video";
import { requireVideoAdmin } from "./map-video.server";
import { bratislavaInput, parseBratislavaInput } from "./precip-range";
const range: VideoRange = {
  kind: "temp",
  from: "2026-12-28T10:00:00.000Z",
  to: "2026-12-28T10:20:00.000Z",
  product: "cappi2km",
};
const row: VideoHistoryRow = {
  station_id: "shmu-11858",
  measured_at: range.from,
  temp: 2,
  gust: 10,
  wind: 3,
  wind_dir: 90,
  pressure: 1000,
  rain: 0.4,
};
describe("Video minulých meraní", () => {
  it("neprenáša meranie do chýbajúcej desaťminútovky", () => {
    const frames = stationVideoFrames([row], range);
    expect(frames.map((f) => f.points.length)).toEqual([1, 0, 0]);
    expect(frames[0]!.points[0]!.value).toBe(2);
  });
  it("ponechá nameranú nulu, ale nevytvorí ju z NULL", () => {
    expect(stationVideoFrames([{ ...row, temp: 0 }], range)[0]!.points[0]!.value).toBe(0);
    expect(stationVideoFrames([{ ...row, temp: null }], range)[0]!.points).toEqual([]);
  });
  it("používa konkrétne radarové súbory a zachová medzeru", () => {
    const frames = radarVideoFrames(
      [
        { time: range.from, file: "old.hdf" },
        { time: range.to, file: "end.hdf" },
        { time: "2026-12-28T10:30:00Z", file: "latest.hdf" },
      ],
      range,
    );
    expect(frames.map((f) => f.file)).toEqual(["old.hdf", undefined, "end.hdf"]);
  });
  it("prevedie náraz 10 m/s na 36 km/h", () => {
    expect(stationVideoFrames([row], { ...range, kind: "gust" })[0]!.points[0]!.value).toBe(36);
  });
  it("smer vyžaduje nameraný smer aj vietor, bezvetrie označí", () => {
    expect(stationVideoFrames([row], { ...range, kind: "direction" })[0]!.points[0]!.value).toBe(
      90,
    );
    expect(
      stationVideoFrames([{ ...row, wind: 0 }], { ...range, kind: "direction" })[0]!.points[0],
    ).toMatchObject({ speed: 0, calm: true });
    expect(
      stationVideoFrames([{ ...row, wind_dir: null }], { ...range, kind: "direction" })[0]!.points,
    ).toEqual([]);
  });
  it("tlak na hladine mora nepočíta bez súčasnej teploty", () => {
    expect(
      stationVideoFrames([{ ...row, temp: null }], { ...range, kind: "pressure" })[0]!.points,
    ).toEqual([]);
    expect(
      stationVideoFrames([row], { ...range, kind: "pressure" })[0]!.points[0]!.value,
    ).toBeGreaterThan(1000);
  });
  it("hodinová zmena tlaku vyžaduje oba časy", () => {
    expect(stationVideoFrames([row], { ...range, kind: "pressureTrend" })[0]!.points).toEqual([]);
    const frames = stationVideoFrames([row, { ...row, measured_at: "2026-12-28T09:00:00Z" }], {
      ...range,
      kind: "pressureTrend",
    });
    expect(frames[0]!.points[0]!.value).toBe(0);
  });
  it("odmietne budúcnosť, opačné hranice, čas mimo kroku aj viac než 48h", () => {
    const now = Date.parse("2026-12-28T12:00:00Z");
    expect(validateVideoRange(range, now)).toBeNull();
    expect(validateVideoRange({ ...range, to: "2026-12-28T13:00:00Z" }, now)).toContain(
      "budúcnosti",
    );
    expect(validateVideoRange({ ...range, to: range.from }, now)).toContain("neskorší");
    expect(validateVideoRange({ ...range, from: "2026-12-28T10:05:00Z" }, now)).toContain(
      "10 minút",
    );
    expect(validateVideoRange({ ...range, from: "2026-12-25T10:00:00Z" }, now)).toContain(
      "48 hodín",
    );
  });
  it("interpretuje čas v SR nezávisle od zariadenia", () => {
    expect(parseBratislavaInput("2026-12-28T11:00")).toBe(range.from);
    expect(bratislavaInput(range.from)).toBe("2026-12-28T11:00");
    expect(parseBratislavaInput("2026-10-25T02:30")).toBeNull();
  });
  it("MP4 preferuje a WebM vydáva iba ako skutočný WebM", () => {
    expect(preferredVideoMime((m) => m.startsWith("video/mp4"))).toBe(
      "video/mp4;codecs=avc1.42001E",
    );
    expect(preferredVideoMime((m) => m === "video/webm")).toBe("video/webm");
    expect(preferredVideoMime(() => false)).toBeNull();
    expect(videoDimensions("fb")).toEqual({ width: 1080, height: 1080 });
    expect(videoDimensions("story")).toEqual({ width: 1080, height: 1920 });
  });
  const frame = (minute: number, ids: number[]): VideoFrame => ({
    time: new Date(Date.parse("2026-12-28T10:00:00Z") + minute * 60_000).toISOString(),
    points: ids.map((id) => ({ id: String(id), lat: 48, lon: 19, value: id })),
  });
  const all = Array.from({ length: 20 }, (_, i) => i);
  it("pri údajoch len v celé hodiny použije hodinový krok", () => {
    const frames = Array.from({ length: 19 }, (_, i) =>
      frame(i * 10, i % 6 ? all.slice(0, i % 5) : all),
    );
    const out = steadyFrames(frames, "temp");
    expect(out.step).toBe(60);
    expect(out.skipped).toBe(15);
    expect(out.frames.map((f) => f.points.length)).toEqual([20, 20, 20, 20]);
  });
  it("pri úplných údajoch nechá 10 minút, vynechá neúplný čas a občasnú stanicu", () => {
    const frames = Array.from({ length: 10 }, (_, i) =>
      frame(i * 10, i === 4 ? [1, 2] : i < 3 ? [...all, 99] : all),
    );
    const out = steadyFrames(frames, "temp");
    expect(out).toMatchObject({ step: 10, skipped: 1 });
    expect(new Set(out.frames.map((f) => f.points.length))).toEqual(new Set([20]));
  });
  it("dlhé obdobie rozdelí na úseky so spoločnou hranicou", () => {
    const parts = videoChunks("2026-12-28T00:00:00.000Z", "2026-12-28T13:00:00.000Z");
    expect(parts).toHaveLength(3);
    expect(parts[1]!.from).toBe(parts[0]!.to);
    expect(parts[2]!.to).toBe("2026-12-28T13:00:00.000Z");
  });
  it("povolí iba serverom overeného administrátora", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(
      requireVideoAdmin({ supabase: { rpc } as never, userId: "owner" }),
    ).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledWith("has_role", { _user_id: "owner", _role: "admin" });
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(
      requireVideoAdmin({ supabase: { rpc } as never, userId: "moderator" }),
    ).rejects.toThrow("administrátor");
    rpc.mockResolvedValue({ data: true, error: { message: "source error" } });
    await expect(
      requireVideoAdmin({ supabase: { rpc } as never, userId: "owner" }),
    ).rejects.toThrow("administrátor");
  });
});

describe("Video zrážok a bleskov", () => {
  const slot = (i: number) => new Date(Date.parse(range.from) + i * 600_000).toISOString();
  const point = (id: string, value: number) => ({ id, lat: 48, lon: 18, value });

  it("úhrn narastá od nuly a údaj z času Od doň nepatrí", () => {
    const frames = [5, 0.4, 0, 0.3].map((v, i) => ({ time: slot(i), points: [point("a", v)] }));
    expect(rainTotals(frames).frames.map((f) => f.points[0]!.value)).toEqual([0, 0.4, 0.4, 0.7]);
  });

  it("vynechá stanicu s výpadkom zrážok, pri dlhom období znesie 1 %", () => {
    const build = (slots: number) =>
      Array.from({ length: slots + 1 }, (_, i) => ({
        time: slot(i),
        points: [point("a", 0.1), ...(i === 2 ? [] : [point("b", 0.1)])],
      }));
    const short = rainTotals(build(6));
    expect(short.dropped).toBe(1);
    expect(short.frames.every((f) => f.points.length === 1)).toBe(true);
    expect(rainTotals(build(144)).dropped).toBe(0);
  });

  it("chýbajúce zrážky nie sú nula", () => {
    const rain = { ...range, kind: "rain" as const };
    expect(stationVideoFrames([row], rain)[0]!.points[0]!.value).toBe(0.4);
    expect(stationVideoFrames([{ ...row, rain: null }], rain)[0]!.points).toEqual([]);
  });

  it("blesky: snímka drží výboj 15 minút a zvyšuje jeho vek", () => {
    const strikes = strikeVideoFrames(
      [
        { struck_at: "2026-12-28T10:00:00.000Z", lat: 48, lon: 18 },
        { struck_at: "2026-12-28T10:06:00.000Z", lat: 48, lon: 18 },
      ],
      { ...range, kind: "lightning", to: "2026-12-28T10:30:00.000Z" },
    );
    const { frames, step } = steadyFrames(strikes, "lightning");
    expect(step).toBe(5);
    expect(frames.map((f) => f.time.slice(11, 16))).toEqual(["10:15", "10:20", "10:25", "10:30"]);
    expect(frames.map((f) => f.points.map((p) => p.value))).toEqual([[5], [10], [], []]);
  });
});
