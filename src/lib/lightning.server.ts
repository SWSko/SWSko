import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { LIGHTNING_WINDOW_MS } from "./lightning-constants";

const STORM_THRESHOLD = 5;
const STORM_COOLDOWN_MS = 30 * 60 * 1000;

/** one strike = same second + ~100 m grid, regardless of which browser reported it */
export function dedupKey(time: number, lat: number, lon: number): string {
  return `${Math.floor(time / 1000)}:${lat.toFixed(3)}:${lon.toFixed(3)}`;
}

type AdminClient = SupabaseClient<Database>;

export async function detectStorms(supabaseAdmin: AdminClient): Promise<void> {
  const since = new Date(Date.now() - LIGHTNING_WINDOW_MS).toISOString();
  const { data: recent, error } = await supabaseAdmin
    .from("lightning_strikes")
    .select("okres, lat, lon")
    .gte("struck_at", since)
    .not("okres", "is", null)
    .limit(5000);
  if (error || !recent?.length) return;

  const byOkres = new Map<string, { count: number; lat: number; lon: number }>();
  for (const row of recent) {
    const name = row.okres as string;
    const entry = byOkres.get(name);
    if (entry) {
      entry.count += 1;
    } else {
      byOkres.set(name, { count: 1, lat: Number(row.lat), lon: Number(row.lon) });
    }
  }

  const hot = [...byOkres.entries()].filter(([, v]) => v.count >= STORM_THRESHOLD);
  if (!hot.length) return;

  const cooldownSince = new Date(Date.now() - STORM_COOLDOWN_MS).toISOString();
  const { data: existing } = await supabaseAdmin
    .from("reports")
    .select("okres")
    .eq("is_auto", true)
    .gte("created_at", cooldownSince);
  const blocked = new Set((existing ?? []).map((r) => r.okres));

  for (const [okres, info] of hot) {
    if (blocked.has(okres)) continue;
    const { error: insertError } = await supabaseAdmin.from("reports").insert({
      typ_javu: "Búrka",
      lokalita: okres,
      okres,
      text_hlasenia: `Automaticky detegovaná búrka — ${info.count} výbojov za posledných 15 minút.`,
      author_id: null,
      author_name: "Automat (Blitzortung)",
      lat: info.lat,
      lon: info.lon,
      is_auto: true,
    });
    if (insertError) continue;
    blocked.add(okres);
  }
}