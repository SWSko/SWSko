import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { loadDistricts, resolveOkres } from "./lightning.server";
import { fetchShmuReadings } from "./shmu-current.server";
import { HEAT_THRESHOLD_C } from "./heat-constants";

type AdminClient = SupabaseClient<Database>;

/** jedno automatické hlásenie o horúčave na okres za 45 minút */
const HEAT_COOLDOWN_MS = 45 * 60 * 1000;

/**
 * Zistí okresy s teplotou nad prahom a vytvorí automatické hlásenie
 * „Vysoké teploty“ do mapy hlásení. Bez flash news a push upozornení.
 */
export async function detectHeat(
  supabaseAdmin: AdminClient,
  origin: string,
): Promise<{ checked: number; alerts: number }> {
  const readings = (await fetchShmuReadings()).filter(
    (r) => r.temp >= HEAT_THRESHOLD_C && r.lat != null && r.lon != null,
  );
  if (!readings.length) return { checked: 0, alerts: 0 };

  const districts = await loadDistricts(origin);

  // najteplejšia stanica na okres
  const hottest = new Map<string, (typeof readings)[number]>();
  for (const r of readings) {
    const okres = resolveOkres(districts, r.lat!, r.lon!);
    if (!okres) continue;
    const prev = hottest.get(okres);
    if (!prev || prev.temp < r.temp) hottest.set(okres, r);
  }
  if (!hottest.size) return { checked: readings.length, alerts: 0 };

  const cooldownSince = new Date(Date.now() - HEAT_COOLDOWN_MS).toISOString();
  const { data: existing } = await supabaseAdmin
    .from("reports")
    .select("okres")
    .eq("is_auto", true)
    .eq("typ_javu", "Vysoké teploty")
    .gte("created_at", cooldownSince);
  const blocked = new Set((existing ?? []).map((r) => r.okres));

  let alerts = 0;
  for (const [okres, r] of hottest) {
    if (blocked.has(okres)) continue;
    const temp = r.temp.toFixed(1).replace(".", ",");
    const { data: inserted, error } = await supabaseAdmin
      .from("reports")
      .upsert(
        {
          typ_javu: "Vysoké teploty",
          lokalita: r.name,
          okres,
          text_hlasenia: `Vysoká teplota vzduchu v okrese ${okres} — ${temp} °C, stanica ${r.name}.`,
          author_id: null,
          author_name: "SWS",
          lat: r.lat!,
          lon: r.lon!,
          is_auto: true,
          auto_key: `teplota:${okres}:${Math.floor(Date.now() / HEAT_COOLDOWN_MS)}`,
        },
        { onConflict: "auto_key", ignoreDuplicates: true },
      )
      .select("id");
    if (error) throw new Error(`Heat report insert failed for ${okres}: ${error.message}`);
    if (!inserted?.length) continue;
    blocked.add(okres);
    alerts++;
  }

  return { checked: readings.length, alerts };
}
