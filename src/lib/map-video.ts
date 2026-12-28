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
  rain: "Úhrn zrážok zo staníc",
  lightning: "Blesky",
} as const;
export type VideoKind = keyof typeof VIDEO_TITLES;
export type VideoFormat = "fb" | "story";
/** Najdlhší úsek meraní v jednej požiadavke. */
export const VIDEO_CHUNK_MS = 6 * 3_600_000;
export const videoRangeSchema = z.object({
  kind: z.enum([
    "radar",
    "temp",
    "gust",
    "direction",
    "pressure",
    "pressureTrend",
    "rain",
    "lightning",
  ]),
  from: z.string().datetime(),
  to: z.string().datetime(),
  product: z.enum(["cappi2km", "zmax"]).default("cappi2km"),
});
export type VideoRange = z.infer<typeof videoRangeSchema>;
export type VideoPoint = {
  id: string;
  lat: number;
  lon: number;
  /** veličina stanice; pri bleskoch vek výboja v minútach */
  value: number;
  /** len pri smere vetra: rýchlosť v km/h; pri bezvetrí sa šípka nekreslí */
  speed?: number;
  calm?: boolean;
};
export type VideoFrame = { time: string; points: VideoPoint[]; file?: string };
export type VideoHistoryRow = {
  station_id: string;
  measured_at: string;
  temp: number | null;
  gust: number | null;
  wind: number | null;
  pressure: number | null;
  wind_dir: number | null;
  rain: number | string | null;
};
export type VideoStrikeRow = { struck_at: string; lat: number; lon: number };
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
      let extra: Pick<VideoPoint, "speed" | "calm"> = {};
      if (range.kind === "temp") value = row.temp;
      if (range.kind === "rain" && row.rain != null && Number(row.rain) >= 0)
        value = Number(row.rain);
      if (range.kind === "gust" && row.gust != null) value = row.gust * 3.6;
      if (
        range.kind === "direction" &&
        row.wind != null &&
        row.wind_dir != null &&
        row.wind_dir >= 0 &&
        row.wind_dir <= 360
      ) {
        value = row.wind_dir;
        extra = { speed: row.wind * 3.6, ...(row.wind < 0.5 ? { calm: true } : {}) };
      }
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
        lat: station.lat,
        lon: station.lon,
        value,
        ...extra,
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

/** Blesky sa kreslia po 5 minútach, každá snímka ukáže výboje za posledných 15 minút. */
export const STRIKE_STEP = 300_000;
export const STRIKE_WINDOW_MIN = 15;

/** Výboje po päťminútovkách (od, do]; vek sa dopočíta až v `strikeWindows`. */
export function strikeVideoFrames(rows: VideoStrikeRow[], range: VideoRange): VideoFrame[] {
  const from = Date.parse(range.from),
    to = Date.parse(range.to);
  const slots = new Map<number, VideoPoint[]>();
  for (let t = from + STRIKE_STEP; t <= to; t += STRIKE_STEP) slots.set(t, []);
  for (const row of rows) {
    const at = Date.parse(row.struck_at);
    const slot = slots.get(Math.ceil(at / STRIKE_STEP) * STRIKE_STEP);
    if (at > from) slot?.push({ id: "", lat: Number(row.lat), lon: Number(row.lon), value: 0 });
  }
  return [...slots].map(([t, points]) => ({ time: new Date(t).toISOString(), points }));
}

/** Kĺzavé 15-minútové okno; začína až tam, kde je celé v zvolenom období. Staršie výboje sú prvé. */
export function strikeWindows(frames: VideoFrame[]): VideoFrame[] {
  const size = (STRIKE_WINDOW_MIN * 60_000) / STRIKE_STEP;
  return frames.slice(size - 1).map((f, i) => ({
    time: f.time,
    points: frames
      .slice(i, i + size)
      .flatMap((part, k) =>
        part.points.map((p) => ({ ...p, value: ((size - 1 - k) * STRIKE_STEP) / 60_000 })),
      ),
  }));
}

/**
 * Narastajúci úhrn zrážok od začiatku obdobia. Ostanú len stanice, ktorým chýba najviac 1 %
 * desaťminútoviek; chýbajúce sa nedopočítavajú, ich úhrn je preto najviac o ne nižší.
 */
export function rainTotals(frames: VideoFrame[]): { frames: VideoFrame[]; dropped: number } {
  // údaj platí za predchádzajúcich 10 minút, čas Od preto do obdobia nepatrí
  const slots = frames.slice(1);
  const seen = new Map<string, number>();
  for (const f of slots) for (const p of f.points) seen.set(p.id, (seen.get(p.id) ?? 0) + 1);
  const needed = slots.length - Math.floor(slots.length * 0.01);
  const sums = new Map<string, VideoPoint>();
  for (const f of slots)
    for (const p of f.points)
      if ((seen.get(p.id) ?? 0) >= needed && !sums.has(p.id)) sums.set(p.id, { ...p, value: 0 });
  if (!sums.size) return { frames: [], dropped: seen.size };
  const out = frames.map((f, i) => {
    if (i)
      for (const p of f.points) {
        const sum = sums.get(p.id);
        if (sum) sum.value = Math.round((sum.value + p.value) * 100) / 100;
      }
    return { time: f.time, points: [...sums.values()].map((p) => ({ ...p })) };
  });
  return { frames: out, dropped: seen.size - sums.size };
}

export type SteadyFrames = {
  frames: VideoFrame[];
  /** krok medzi snímkami v minútach; null = nepravidelný */
  step: number | null;
  /** koľko časov z obdobia sa vynechalo */
  skipped: number;
  /** len pri zrážkach: stanice vynechané pre výpadky meraní */
  dropped?: number;
};

/**
 * Zjednotí snímky, aby počet staníc vo videu neskákal. Použije najjemnejší pravidelný krok, pri ktorom
 * má údaje aspoň 80 % časov, vynechá časy s menej než 60 % staníc a ponechá len stanice,
 * ktoré merali aspoň v 80 % zostávajúcich časov. Nič sa nedopočítava.
 */
export function steadyFrames(frames: VideoFrame[], kind: VideoKind): SteadyFrames {
  if (kind === "lightning") return { frames: strikeWindows(frames), step: 5, skipped: 0 };
  if (kind === "rain") return { ...rainTotals(frames), step: 10, skipped: 0 };
  const most = Math.max(0, ...frames.map((f) => f.points.length));
  const complete = (f: VideoFrame) =>
    kind === "radar" ? !!f.file : f.points.length > 0 && f.points.length >= most * 0.6;
  let kept = frames.filter(complete);
  let step: number | null = null;
  for (const minutes of [10, 20, 30, 60]) {
    const slots = frames.filter((f) => Date.parse(f.time) % (minutes * 60_000) === 0);
    const good = slots.filter(complete);
    if (good.length >= 2 && good.length >= slots.length * 0.8) {
      kept = good;
      step = minutes;
      break;
    }
  }
  const skipped = frames.length - kept.length;
  if (kind === "radar") return { frames: kept, step, skipped };
  const seen = new Map<string, number>();
  for (const f of kept) for (const p of f.points) seen.set(p.id, (seen.get(p.id) ?? 0) + 1);
  const steady = (id: string) => (seen.get(id) ?? 0) >= kept.length * 0.8;
  return {
    frames: kept.map((f) => ({ ...f, points: f.points.filter((p) => steady(p.id)) })),
    step,
    skipped,
  };
}

/** Rozdelí obdobie na úseky pre súbežné načítanie; susedné úseky majú spoločnú hranicu. */
export function videoChunks(from: string, to: string): { from: string; to: string }[] {
  const end = Date.parse(to);
  const out: { from: string; to: string }[] = [];
  for (let at = Date.parse(from); at < end; at += VIDEO_CHUNK_MS)
    out.push({
      from: new Date(at).toISOString(),
      to: new Date(Math.min(at + VIDEO_CHUNK_MS, end)).toISOString(),
    });
  return out;
}

export function videoDimensions(format: VideoFormat) {
  return { width: 1080, height: format === "story" ? 1920 : 1080 };
}
export function preferredVideoMime(supported: (mime: string) => boolean): string | null {
  return (
    ["video/mp4;codecs=avc1.42001E", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(
      supported,
    ) ?? null
  );
}
