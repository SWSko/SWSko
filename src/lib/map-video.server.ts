import type { SupabaseClient } from "@supabase/supabase-js";
import type { VideoRange, VideoHistoryRow, VideoBounds } from "@/lib/map-video";
import {
  VIDEO_CHUNK_MS,
  stationVideoFrames,
  radarVideoFrames,
  validateVideoRange,
} from "@/lib/map-video";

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
  }[range.kind];
  const rows = await Promise.all(
    parts.map(async (at): Promise<VideoHistoryRow[]> => {
      const { data, error } = await supabaseAdmin
        .from("station_history")
        .select("station_id,measured_at,temp,gust,wind,pressure,wind_dir")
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
