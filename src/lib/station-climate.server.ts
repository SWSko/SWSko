import type { SupabaseClient } from "@supabase/supabase-js";
import { SHMU_STATIONS } from "@/lib/shmu-stations";
import { parseClimateIndex, parseClimateMonth } from "@/lib/station-climate";

const BASE = "https://opendata.shmu.sk/meteorology/climate/recent/data/daily";
const STATE_KEY = "station_climate_import";
/** Mesiac má 3,3 MB; viac naraz by narazilo na limit požiadaviek jedného behu. */
const MONTHS_PER_RUN = 8;
const BUDGET_MS = 40_000;
const CHUNK = 1000;

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`SHMÚ ${res.status}: ${url}`);
  return res;
}

/** Načíta zo SHMÚ mesiace, ktoré ešte nemáme alebo ktoré SHMÚ odvtedy opravilo (od najnovšieho). */
export async function importStationClimate(
  supabase: SupabaseClient,
): Promise<Record<string, unknown>> {
  const started = Date.now();
  const saved = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", STATE_KEY)
    .maybeSingle();
  if (saved.error) throw saved.error;
  const state = { ...((saved.data?.value as Record<string, string> | null) ?? {}) };
  const index = parseClimateIndex(await (await get(`${BASE}/`)).text());
  if (!index.size) throw new Error("SHMÚ: prázdny zoznam mesiacov");
  const todo = [...index].filter(([m, v]) => state[m] !== v).sort((a, b) => (a[0] < b[0] ? 1 : -1));

  const done: string[] = [];
  let rows = 0;
  let failure: unknown = null;
  try {
    for (const [month, version] of todo.slice(0, MONTHS_PER_RUN)) {
      if (Date.now() - started > BUDGET_MS) break;
      const file = (await (
        await get(`${BASE}/${month}/${encodeURIComponent(`kli-inter - ${month}.json`)}`)
      ).json()) as { data?: Parameters<typeof parseClimateMonth>[0] };
      const list = parseClimateMonth(file.data ?? [], SHMU_STATIONS);
      if (!list.length) throw new Error(`SHMÚ: mesiac ${month} je prázdny`);
      for (let i = 0; i < list.length; i += CHUNK) {
        const { error } = await supabase
          .from("station_climate_daily")
          .upsert(list.slice(i, i + CHUNK), { onConflict: "station_id,day" });
        if (error) throw error;
      }
      state[month] = version;
      done.push(month);
      rows += list.length;
    }
  } catch (e) {
    failure = e;
  }
  // hotové mesiace sa zapíšu, aj keď ďalší zlyhal
  if (done.length) {
    const { error } = await supabase
      .from("site_settings")
      .upsert({ key: STATE_KEY, value: state }, { onConflict: "key" });
    if (error) throw error;
  }
  if (failure) throw failure;
  return { months: done, rows, remaining: todo.length - done.length };
}
