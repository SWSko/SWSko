import type { SupabaseClient } from "@supabase/supabase-js";
import { SHMU_STATIONS } from "@/lib/shmu-stations";
import { parseClimateIndex, parseClimateMonth } from "@/lib/station-climate";

const BASE = "https://opendata.shmu.sk/meteorology/climate/recent/data/daily";
const STATE_KEY = "station_climate_import";
const CHECK_KEY = "station_climate_check";
/** Mesiac má 3,3 MB; plánovač čaká na celú odpoveď najviac 30 sekúnd. */
const MONTHS_PER_RUN = 3;
const BUDGET_MS = 10_000;
const HOUR = 3_600_000;
const CHUNK = 1000;

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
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
    done.push(month);
    rows += list.length;
    // hotový mesiac sa zapíše hneď, aby ho prerušený beh nesťahoval znova
    state[month] = version;
    const { error } = await supabase
      .from("site_settings")
      .upsert({ key: STATE_KEY, value: state }, { onConflict: "key" });
    if (error) throw error;
  }
  const remaining = todo.length - done.length;
  return { months: done, rows, remaining, ...(todo.length ? {} : { quiet: true }) };
}

/**
 * Volá sa každých 10 minút: raz za deň pozrie, či SHMÚ zverejnilo nový mesiac. Kým nejaké mesiace
 * chýbajú, pokračuje pri každom volaní, po chybe skúsi znova o hodinu.
 */
export async function stationClimateTick(supabase: SupabaseClient, now = Date.now()) {
  const { data, error } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", CHECK_KEY)
    .maybeSingle();
  if (error) throw error;
  const next = Number((data?.value as { next?: number } | null)?.next ?? 0);
  if (now < next) return;
  const plan = async (at: number) => {
    const { error: e } = await supabase
      .from("site_settings")
      .upsert({ key: CHECK_KEY, value: { next: at } }, { onConflict: "key" });
    if (e) throw e;
  };
  await plan(now + HOUR);
  const { runJobLogged } = await import("@/lib/job-runs.server");
  const run = await runJobLogged("station-climate-import", () => importStationClimate(supabase));
  if (run.ok) await plan(Number(run.result["remaining"] ?? 0) > 0 ? now : now + 23 * HOUR);
}
