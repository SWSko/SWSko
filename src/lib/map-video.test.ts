import { describe, expect, it, vi } from "vitest";
import {
  preferredVideoMime,
  radarVideoFrames,
  stationVideoFrames,
  validateVideoRange,
  videoDimensions,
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
  station_name: "Hurbanovo",
  measured_at: range.from,
  temp: 2,
  gust: 10,
  wind: 3,
  wind_dir: 90,
  pressure: 1000,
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
  it("smer vyžaduje nameraný smer aj vietor, bezvetrie nezobrazuje", () => {
    expect(stationVideoFrames([row], { ...range, kind: "direction" })[0]!.points[0]!.value).toBe(
      90,
    );
    expect(
      stationVideoFrames([{ ...row, wind: 0 }], { ...range, kind: "direction" })[0]!.points,
    ).toEqual([]);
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
    expect(videoDimensions("square")).toEqual({ width: 1080, height: 1080 });
    expect(videoDimensions("story")).toEqual({ width: 1080, height: 1920 });
    expect(videoDimensions("wide")).toEqual({ width: 1920, height: 1080 });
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
