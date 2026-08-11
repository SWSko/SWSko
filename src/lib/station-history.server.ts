import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchShmuReadings } from "@/lib/shmu-current.server";

/**
 * Uloží aktuálne merania staníc do histórie, aby sa dal vykresliť
 * priebeh teploty a vetra za posledných 24 hodín.
 */
export async function snapshotStations(
  supabase: SupabaseClient,
): Promise<{ stored: number }> {
  const readings = await fetchShmuReadings();
  if (!readings.length) return { stored: 0 };

  const rows = readings.map((r) => ({
    station_id: r.id,
    station_name: r.name,
    // zaokrúhlime na 10 minút, aby história nerástla zbytočne rýchlo
    measured_at: new Date(
      Math.round(new Date(r.obsTime).getTime() / 600_000) * 600_000,
    ).toISOString(),
    temp: r.temp,
    wind: r.wind ?? null,
    gust: r.gust ?? null,
    humidity: r.humidity ?? null,
    pressure: r.pressure ?? null,
    rain: r.rain ?? null,
    snow: r.snow ?? null,
    wind_dir: r.windDir ?? null,
  }));

  const { error } = await supabase
    .from("station_history")
    .upsert(rows, { onConflict: "station_id,measured_at", ignoreDuplicates: true });
  if (error) throw error;
  return { stored: rows.length };
}
