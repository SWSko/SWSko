import type { SupabaseClient } from "@supabase/supabase-js";
import { SHMU_STATION_MAP, isExcludedFromTemp, isPlausibleTemp } from "@/lib/shmu-stations";

const SHMU_HOSTS = ["https://opendata.shmu.sk", "http://opendata.shmu.sk"];
const SHMU_PATH = "/meteorology/climate/now/data";

/** Koľko archívnych súborov spracujeme počas jedného behu (limit externých volaní). */
const MAX_FILES_PER_RUN = 30;

async function shmuFetch(path: string): Promise<Response | null> {
  for (const host of SHMU_HOSTS) {
    try {
      const res = await fetch(`${host}${SHMU_PATH}${path}`);
      if (res.ok) return res;
    } catch {
      // skúsime ďalší protokol
    }
  }
  return null;
}

function skDay(offsetDays = 0): { folder: string; iso: string } {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return { folder: iso.replaceAll("-", ""), iso };
}

type Extreme = { name: string; temp: number; time: string };

/**
 * Prírastkovo dopočíta denné teplotné maximum a minimum zo SHMÚ archívu
 * a uloží ich do databázy. Jeden beh spracuje najviac MAX_FILES_PER_RUN
 * súborov, takže sa nikdy nepribliži limitu externých volaní.
 */
export async function updateDailyExtremes(
  supabase: SupabaseClient,
  dayOffset = 0,
): Promise<{ day: string; processed: number; remaining: number }> {
  const { folder, iso } = skDay(dayOffset);

  const { data: row } = await supabase
    .from("daily_temp_extremes")
    .select("*")
    .eq("day", iso)
    .maybeSingle();

  const done = new Set<string>((row?.processed_files as string[] | undefined) ?? []);
  let max: Extreme | null =
    row?.max_temp != null
      ? { name: row.max_name as string, temp: Number(row.max_temp), time: row.max_time as string }
      : null;
  let min: Extreme | null =
    row?.min_temp != null
      ? { name: row.min_name as string, temp: Number(row.min_temp), time: row.min_time as string }
      : null;

  const listing = await shmuFetch(`/${folder}/`);
  if (!listing) return { day: iso, processed: 0, remaining: 0 };
  const html = await listing.text();
  const all = [...html.matchAll(/href="(aws1min[^"]+\.json)"/g)].map((m) => m[1]!);

  // jeden súbor pokrýva ~14 minút meraní, každý 2. súbor (10 min) pokryje deň bez dier
  const candidates = all.filter((_, i) => i % 2 === 0);
  const last = all[all.length - 1];
  if (last && !candidates.includes(last)) candidates.push(last);

  const todo = candidates.filter((f) => !done.has(f));
  // najnovšie súbory majú prednosť, aby aktuálna špička nikdy nemeškala
  const picked = todo.slice(-MAX_FILES_PER_RUN);

  for (let i = 0; i < picked.length; i += 6) {
    const batch = picked.slice(i, i + 6);
    const payloads = await Promise.all(
      batch.map(async (file) => {
        const res = await shmuFetch(`/${folder}/${file}`);
        if (!res) return null;
        try {
          const json = (await res.json()) as {
            data?: Array<{ ind_kli?: number; minuta?: string; t?: number | null }>;
          };
          done.add(file);
          return json;
        } catch {
          return null;
        }
      }),
    );
    for (const payload of payloads) {
      for (const r of payload?.data ?? []) {
        if (typeof r.ind_kli !== "number" || typeof r.t !== "number" || !r.minuta) continue;
        const station = SHMU_STATION_MAP[r.ind_kli];
        if (!station) continue;
        if (!isPlausibleTemp(r.t, station.name)) continue;
        if (isExcludedFromTemp(station.name)) continue;
        // SHMÚ uvádza čas v SEČ (UTC+1) po celý rok
        const entry: Extreme = { name: station.name, temp: r.t, time: `${r.minuta}+01:00` };
        // archív niekedy obsahuje aj merania z predchádzajúceho dňa — tie ignorujeme
        const entryDay = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Europe/Bratislava",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(entry.time));
        if (entryDay !== iso) continue;
        if (!max || entry.temp > max.temp) max = entry;
        if (!min || entry.temp < min.temp) min = entry;
      }
    }
  }

  await supabase.from("daily_temp_extremes").upsert(
    {
      day: iso,
      max_temp: max?.temp ?? null,
      max_name: max?.name ?? null,
      max_time: max?.time ?? null,
      min_temp: min?.temp ?? null,
      min_name: min?.name ?? null,
      min_time: min?.time ?? null,
      processed_files: [...done],
      updated_at: new Date().toISOString(),
    },
    { onConflict: "day" },
  );

  return { day: iso, processed: picked.length, remaining: todo.length - picked.length };
}
