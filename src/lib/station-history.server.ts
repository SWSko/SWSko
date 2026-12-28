import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchShmuReadings } from "@/lib/shmu-current.server";
import { loadArchiveRain } from "@/lib/shmu-rain-archive.server";

/**
 * Uloží aktuálne merania staníc do histórie, aby sa dal vykresliť
 * priebeh teploty a vetra za posledných 24 hodín.
 */
export async function snapshotStations(
  supabase: SupabaseClient,
): Promise<{ stored: number; rainIntervals: number }> {
  const readings = await fetchShmuReadings();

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
    // Rolling rain must not be saved against a rounded ten-minute timestamp.
    rain: null,
    snow: r.snow ?? null,
    wind_dir: r.windDir ?? null,
  }));

  if (rows.length) {
    const { error } = await supabase
      .from("station_history")
      .upsert(rows, { onConflict: "station_id,measured_at", ignoreDuplicates: true });
    if (error) throw error;
  }
  const end = Math.floor(Date.now() / 600_000) * 600_000;
  const from = new Date(end - 2 * 3_600_000).toISOString();
  const to = new Date(end).toISOString();
  // Archív vracia celé hodiny, teda aj časy pred `from`. Tie sme z histórie nečítali, takže by sa
  // ich teplota, vietor a tlak prepísali na prázdne.
  const rainRows = (await loadArchiveRain({ from, to })).filter(
    (row) => Date.parse(row.measured_at) > Date.parse(from),
  );
  // Preserve all temperature/wind observations when correcting rain or filling a missed slot.
  const saved = new Map<string, Record<string, unknown>>();
  for (let offset = 0; ; offset += 1000) {
    const { data: existing, error: readError } = await supabase
      .from("station_history")
      .select("*")
      .gt("measured_at", from)
      .lte("measured_at", to)
      .order("measured_at")
      .order("station_id")
      .range(offset, offset + 999);
    if (readError) throw readError;
    for (const row of existing ?? [])
      saved.set(`${row.station_id}|${Date.parse(row.measured_at)}`, row);
    if ((existing ?? []).length < 1000) break;
  }
  // Explicitné stĺpce: zmiešané sady kľúčov by v hromadnom upserte doplnili NULL aj do id/created_at.
  const repaired = rainRows.map((row) => {
    const prev = saved.get(`${row.station_id}|${Date.parse(row.measured_at)}`) ?? {};
    return {
      station_id: row.station_id,
      station_name: prev.station_name ?? row.station_name,
      measured_at: row.measured_at,
      temp: prev.temp ?? row.obs?.temp ?? null,
      wind: prev.wind ?? row.obs?.wind ?? null,
      gust: prev.gust ?? row.gust ?? null,
      humidity: prev.humidity ?? row.obs?.humidity ?? null,
      pressure: prev.pressure ?? row.obs?.pressure ?? null,
      rain: row.rain,
      snow: prev.snow ?? null,
      wind_dir: prev.wind_dir ?? row.obs?.wind_dir ?? null,
    };
  });
  for (let i = 0; i < repaired.length; i += 500) {
    const { error: repairError } = await supabase
      .from("station_history")
      .upsert(repaired.slice(i, i + 500), { onConflict: "station_id,measured_at" });
    if (repairError) throw repairError;
  }
  return { stored: rows.length, rainIntervals: repaired.length };
}
