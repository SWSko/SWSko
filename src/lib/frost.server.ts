import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { loadDistricts, resolveOkres } from "./lightning.server";
import { fetchShmuReadings } from "./shmu-current.server";
import { FROST_THRESHOLD_C } from "./frost-constants";

type AdminClient = SupabaseClient<Database>;

/** jedno automatické hlásenie o mraze na okres za 45 minút */
const FROST_COOLDOWN_MS = 45 * 60 * 1000;

/**
 * Zistí okresy s teplotou pod nulou a vytvorí automatické hlásenie „Mráz“
 * do mapy hlásení. Bez flash news a push upozornení (rovnako ako horúčava).
 */
export async function detectFrost(
  supabaseAdmin: AdminClient,
  origin: string,
): Promise<{ checked: number; alerts: number }> {
  const readings = (await fetchShmuReadings()).filter(
    (r) => r.temp < FROST_THRESHOLD_C && r.lat != null && r.lon != null,
  );
  if (!readings.length) return { checked: 0, alerts: 0 };

  const districts = await loadDistricts(origin);

  // najchladnejšia stanica na okres
  const coldest = new Map<string, (typeof readings)[number]>();
  for (const r of readings) {
    const okres = resolveOkres(districts, r.lat!, r.lon!);
    if (!okres) continue;
    const prev = coldest.get(okres);
    if (!prev || prev.temp > r.temp) coldest.set(okres, r);
  }
  if (!coldest.size) return { checked: readings.length, alerts: 0 };

  const cooldownSince = new Date(Date.now() - FROST_COOLDOWN_MS).toISOString();
  const { data: existing } = await supabaseAdmin
    .from("reports")
    .select("okres")
    .eq("is_auto", true)
    .eq("typ_javu", "Mráz")
    .gte("created_at", cooldownSince);
  const blocked = new Set((existing ?? []).map((r) => r.okres));

  let alerts = 0;
  for (const [okres, r] of coldest) {
    if (blocked.has(okres)) continue;
    const temp = r.temp.toFixed(1).replace(".", ",");
    const { data: inserted, error } = await supabaseAdmin
      .from("reports")
      .upsert(
        {
          typ_javu: "Mráz",
          lokalita: r.name,
          okres,
          text_hlasenia: `Mráz v okrese ${okres} — ${temp} °C, stanica ${r.name}.`,
          author_id: null,
          author_name: "SWS",
          lat: r.lat!,
          lon: r.lon!,
          is_auto: true,
          auto_key: `mraz:${okres}:${Math.floor(Date.now() / FROST_COOLDOWN_MS)}`,
        },
        { onConflict: "auto_key", ignoreDuplicates: true },
      )
      .select("id");
    if (error) throw new Error(`Frost report insert failed for ${okres}: ${error.message}`);
    if (!inserted?.length) continue;
    blocked.add(okres);
    alerts++;
  }

  return { checked: readings.length, alerts };
}
