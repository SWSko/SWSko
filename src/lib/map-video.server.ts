import type { SupabaseClient } from "@supabase/supabase-js";
import type { VideoRange, VideoHistoryRow, VideoBounds } from "@/lib/map-video";
import { stationVideoFrames, radarVideoFrames, validateVideoRange } from "@/lib/map-video";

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
  if (Date.parse(range.to) - Date.parse(range.from) > 3_600_000)
    throw new Error("Merania načítavajte po hodinách.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const from = new Date(
    Date.parse(range.from) - (range.kind === "pressureTrend" ? 3_600_000 : 0),
  ).toISOString();
  const rows: VideoHistoryRow[] = [];
  let cursor: { time: string; station: string } | null = null;
  for (;;) {
    let q = supabaseAdmin
      .from("station_history")
      .select("station_id,station_name,measured_at,temp,gust,wind,pressure,wind_dir")
      .gte("measured_at", from)
      .lte("measured_at", range.to)
      .order("measured_at")
      .order("station_id")
      .limit(1000);
    if (cursor)
      q = q.or(
        `measured_at.gt.${cursor.time},and(measured_at.eq.${cursor.time},station_id.gt.${cursor.station})`,
      );
    const { data, error } = await q;
    if (error) throw new Error("Merania sa nepodarilo načítať. Skúste znova.");
    if (!data?.length) break;
    rows.push(...data);
    const last = data.at(-1)!;
    cursor = { time: last.measured_at, station: last.station_id };
  }
  return stationVideoFrames(rows, range);
}
