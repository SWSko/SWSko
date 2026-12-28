import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Prepočíta rekordy staníc. Počíta ich priamo databáza (funkcie z migrácie 0028) z trvalých denných
 * údajov: teploty zo station_daily_extremes, nárazy a zrážky zo station_daily_log.
 */
export async function rebuildStationRecords(
  supabase: SupabaseClient,
): Promise<{ stations: number }> {
  const log = await supabase.rpc("refresh_station_daily_log");
  if (log.error) throw log.error;
  const { data, error } = await supabase.rpc("rebuild_station_records");
  if (error) throw error;
  return { stations: Number(data ?? 0) };
}
