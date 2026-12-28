import type { SupabaseClient } from "@supabase/supabase-js";
import type { VideoRange, VideoHistoryRow, VideoBounds, VideoStrikeRow } from "@/lib/map-video";
import {
  VIDEO_CHUNK_MS,
  VIDEO_STEP,
  stationVideoFrames,
  strikeVideoFrames,
  radarVideoFrames,
  validateVideoRange,
} from "@/lib/map-video";

/** Výrez „Slovensko a okolie“ (RADAR_REGION_BOUNDS), rovnaký ako pri radare. */
const STRIKE_BOX = { south: 46.15, west: 13.75, north: 50.6, east: 23.7 };
/** Databáza vráti najviac 1000 riadkov na jednu požiadavku. */
const PAGE = 1000;

/** Všetky výboje za jednu desaťminútovku (od, do]. */
async function strikesBetween(from: number, to: number): Promise<VideoStrikeRow[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows: VideoStrikeRow[] = [];
  for (;;) {
    const { data, error } = await supabaseAdmin
      .from("lightning_strikes")
      .select("struck_at, lat, lon")
      .gt("struck_at", new Date(from).toISOString())
      .lte("struck_at", new Date(to).toISOString())
      .gte("lat", STRIKE_BOX.south)
      .lte("lat", STRIKE_BOX.north)
      .gte("lon", STRIKE_BOX.west)
      .lte("lon", STRIKE_BOX.east)
      .order("struck_at")
      .order("id")
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error("Blesky sa nepodarilo načítať. Skúste znova.");
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return rows;
  }
}

export async function requireVideoAdmin(context: {
  supabase: Pick<SupabaseClient, "rpc">;
  userId: string;
}) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || data !== true) throw new Error("Video môže stiahnuť iba administrátor.");
}
export async function videoHistoryBounds(
  kind: VideoRange["kind"],
  product: VideoRange["product"],
): Promise<VideoBounds | null> {
  if (kind === "radar") {
    const { listShmuFrames } = await import("@/lib/shmu-radar.server");
    const frames = await listShmuFrames(600, product);
    return frames.length ? { oldest: frames[0]!.time, newest: frames.at(-1)!.time } : null;
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (kind === "lightning") {
    const { data, error } = await supabaseAdmin
      .from("lightning_strikes")
      .select("struck_at")
      .order("struck_at")
      .limit(1);
    if (error) throw new Error("Históriu bleskov sa nepodarilo načítať.");
    if (!data?.[0]) return null;
    // aj čas bez výbojov je platný údaj, preto história siaha až po súčasnosť
    const round = (ms: number) => new Date(Math.floor(ms / VIDEO_STEP) * VIDEO_STEP).toISOString();
    return { oldest: round(Date.parse(data[0].struck_at)), newest: round(Date.now()) };
  }
  const column = kind === "direction" ? "wind_dir" : kind === "pressureTrend" ? "pressure" : kind;
  const read = (asc: boolean) =>
    supabaseAdmin
      .from("station_history")
      .select("measured_at")
      .not(column, "is", null)
      .order("measured_at", { ascending: asc })
      .limit(1);
  const [first, last] = await Promise.all([read(true), read(false)]);
  if (first.error || last.error) throw new Error("Históriu meraní sa nepodarilo načítať.");
  return first.data?.[0] && last.data?.[0]
    ? { oldest: first.data[0].measured_at, newest: last.data[0].measured_at }
    : null;
}
export async function loadVideoChunk(range: VideoRange) {
  const invalid = validateVideoRange(range);
  if (invalid) throw new Error(invalid);
  if (range.kind === "radar") {
    const { listShmuFrames } = await import("@/lib/shmu-radar.server");
    return radarVideoFrames(await listShmuFrames(600, range.product), range);
  }
  const from = Date.parse(range.from),
    to = Date.parse(range.to);
  if (to - from > VIDEO_CHUNK_MS) throw new Error("Merania načítavajte po kratších úsekoch.");
  if (range.kind === "lightning") {
    const starts: number[] = [];
    for (let at = from; at < to; at += VIDEO_STEP) starts.push(at);
    const slots = await Promise.all(starts.map((at) => strikesBetween(at, at + VIDEO_STEP)));
    return strikeVideoFrames(slots.flat(), range);
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const hour = 3_600_000,
    first = from - (range.kind === "pressureTrend" ? hour : 0);
  // hodina má najviac asi 600 riadkov, zmestí sa do jednej odpovede; hodiny sa čítajú súbežne
  const parts: number[] = [];
  for (let at = first; at <= to; at += hour) parts.push(at);
  const column = {
    temp: "temp",
    gust: "gust",
    direction: "wind_dir",
    pressure: "pressure",
    pressureTrend: "pressure",
    rain: "rain",
  }[range.kind];
  const rows = await Promise.all(
    parts.map(async (at): Promise<VideoHistoryRow[]> => {
      const { data, error } = await supabaseAdmin
        .from("station_history")
        .select("station_id,measured_at,temp,gust,wind,pressure,wind_dir,rain")
        .gte("measured_at", new Date(at).toISOString())
        .lt("measured_at", new Date(Math.min(at + hour, to + 1)).toISOString())
        .not(column, "is", null)
        .limit(1000);
      if (error) throw new Error("Merania sa nepodarilo načítať. Skúste znova.");
      return data ?? [];
    }),
  );
  return stationVideoFrames(rows.flat(), range);
}
