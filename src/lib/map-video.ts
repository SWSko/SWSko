import { z } from "zod";
import { reduceToMsl, shmuAltitude } from "@/lib/pressure-msl";
import { SHMU_STATIONS } from "@/lib/shmu-stations";

export const VIDEO_STEP = 600_000;
export const VIDEO_TITLES = {
  radar: "Radar zrážok",
  temp: "Teplota vzduchu",
  gust: "Nárazy vetra",
  direction: "Smer vetra",
  pressure: "Tlak na hladine mora",
  pressureTrend: "Zmena tlaku za hodinu",
} as const;
export type VideoKind = keyof typeof VIDEO_TITLES;
export type VideoFormat = "square" | "story" | "wide";
export const videoRangeSchema = z.object({
  kind: z.enum(["radar", "temp", "gust", "direction", "pressure", "pressureTrend"]),
  from: z.string().datetime(),
  to: z.string().datetime(),
  product: z.enum(["cappi2km", "zmax"]).default("cappi2km"),
});
export type VideoRange = z.infer<typeof videoRangeSchema>;
export type VideoPoint = { id: string; name: string; lat: number; lon: number; value: number };
export type VideoFrame = { time: string; points: VideoPoint[]; file?: string };
export type VideoHistoryRow = {
  station_id: string;
  station_name: string;
  measured_at: string;
  temp: number | null;
  gust: number | null;
  wind: number | null;
  pressure: number | null;
  wind_dir: number | null;
};
export type VideoBounds = { oldest: string; newest: string };

export function validateVideoRange(range: Pick<VideoRange, "from" | "to">, now = Date.now()) {
  const from = Date.parse(range.from),
    to = Date.parse(range.to);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return "Zadajte platný dátum a čas.";
  if (from % VIDEO_STEP || to % VIDEO_STEP) return "Čas musí byť po 10 minútach.";
  if (to <= from) return "Čas Do musí byť neskorší ako čas Od.";
  if (to - from > 48 * 3_600_000) return "Obdobie môže mať najviac 48 hodín.";
  if (to > now) return "Koniec obdobia nemôže byť v budúcnosti.";
  return null;
}

/** Closed time range, exact stored timestamps only: never forward-fill a missing observation. */
export function stationVideoFrames(rows: VideoHistoryRow[], range: VideoRange): VideoFrame[] {
  const byTime = new Map<string, Map<string, VideoHistoryRow>>();
  for (const row of rows) {
    const time = new Date(row.measured_at).toISOString();
    const group = byTime.get(time) ?? new Map<string, VideoHistoryRow>();
    group.set(row.station_id, row);
    byTime.set(time, group);
  }
  const frames: VideoFrame[] = [];
  for (let t = Date.parse(range.from); t <= Date.parse(range.to); t += VIDEO_STEP) {
    const time = new Date(t).toISOString(),
      group = byTime.get(time);
    const points: VideoPoint[] = [];
    for (const row of group?.values() ?? []) {
      const station = SHMU_STATIONS.find((s) => `shmu-${s.id}` === row.station_id);
      if (!station) continue;
      let value: number | null = null;
      if (range.kind === "temp") value = row.temp;
      if (range.kind === "gust" && row.gust != null) value = row.gust * 3.6;
      if (
        range.kind === "direction" &&
        row.wind != null &&
        row.wind >= 0.5 &&
        row.wind_dir != null &&
        row.wind_dir >= 0 &&
        row.wind_dir <= 360
      )
        value = row.wind_dir;
      if (range.kind === "pressure" || range.kind === "pressureTrend") {
        const msl = (r: VideoHistoryRow | undefined) =>
          r?.pressure != null && r.temp != null
            ? reduceToMsl(r.pressure, shmuAltitude(r.station_id), r.temp)
            : null;
        const current = msl(row);
        if (current != null && current >= 940 && current <= 1070) {
          value = current;
          if (range.kind === "pressureTrend") {
            const prev = msl(
              byTime.get(new Date(t - 3_600_000).toISOString())?.get(row.station_id),
            );
            value = prev != null && prev >= 940 && prev <= 1070 ? current - prev : null;
          }
        }
      }
      if (value == null || !Number.isFinite(value)) continue;
      points.push({
        id: row.station_id,
        name: row.station_name,
        lat: station.lat,
        lon: station.lon,
        value,
      });
    }
    frames.push({ time, points });
  }
  return frames;
}

/** Fixed ten-minute sampling; gaps remain explicit frames, never a latest-image fallback. */
export function radarVideoFrames(
  available: { time: string; file: string }[],
  range: VideoRange,
): VideoFrame[] {
  const byTime = new Map(available.map((f) => [Date.parse(f.time), f.file]));
  const frames: VideoFrame[] = [];
  for (let t = Date.parse(range.from); t <= Date.parse(range.to); t += VIDEO_STEP) {
    const file = byTime.get(t);
    frames.push({ time: new Date(t).toISOString(), points: [], ...(file ? { file } : {}) });
  }
  return frames;
}
export function videoDimensions(format: VideoFormat) {
  return format === "story"
    ? { width: 1080, height: 1920 }
    : format === "wide"
      ? { width: 1920, height: 1080 }
      : { width: 1080, height: 1080 };
}
export function preferredVideoMime(supported: (mime: string) => boolean): string | null {
  return (
    ["video/mp4;codecs=avc1.42001E", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(
      supported,
    ) ?? null
  );
}
