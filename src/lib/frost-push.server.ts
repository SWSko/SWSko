import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SHMU_STATION_MAP } from "./shmu-stations";
import { fetchShmuRowsWindow } from "./shmu-current.server";
import { loadDistricts, resolveOkres } from "./lightning.server";
import { FROST_PUSH_KEY, parseFrostPushSettings } from "./frost-push-settings";

type AdminClient = SupabaseClient<Database>;

/** Posledné meranie nesmie byť staršie (SHMÚ publikuje s ~10 min oneskorením). */
const MAX_AGE_MS = 30 * 60_000;
/** Pokles porovnávame s meraním spred aspoň 40 minút. */
const TREND_MIN_MS = 40 * 60_000;
/** Teplota musela za ten čas klesnúť aspoň o toľko °C. */
const MIN_DROP = 0.3;
/** Jedno upozornenie na okres za noc. */
const SLOT_MINUTES = 12 * 60;

/**
 * Push „hrozí mráz“ pre okresy, kde prízemná teplota (5 cm nad zemou) na
 * stanici SHMÚ klesla na prah z administrácie alebo pod neho a stále klesá.
 * Dostanú ho len prihlásení používatelia so zapnutým notif_frost pre svoj
 * domovský okres alebo okres obľúbeného miesta.
 */
export async function detectFrostPush(
  supabaseAdmin: AdminClient,
  origin: string,
): Promise<{ enabled: boolean; candidates: number; sent: number }> {
  const { data: setting } = await supabaseAdmin
    .from("site_settings")
    .select("value")
    .eq("key", FROST_PUSH_KEY)
    .maybeSingle();
  const cfg = parseFrostPushSettings(setting?.value);
  if (!cfg.enabled) return { enabled: false, candidates: 0, sent: 0 };

  const rows = await fetchShmuRowsWindow(75);
  const byStation = new Map<number, Array<{ time: number; v: number }>>();
  for (const r of rows) {
    if (r.tprz == null || r.tprz < -40 || r.tprz > 45) continue;
    const list = byStation.get(r.ind) ?? [];
    list.push({ time: r.time, v: r.tprz });
    byStation.set(r.ind, list);
  }

  const now = Date.now();
  const hits: Array<{ name: string; lat: number; lon: number; temp: number }> = [];
  for (const [ind, list] of byStation) {
    const station = SHMU_STATION_MAP[ind];
    if (!station) continue;
    list.sort((a, b) => a.time - b.time);
    const last = list[list.length - 1]!;
    if (now - last.time > MAX_AGE_MS || last.v > cfg.threshold) continue;
    const earlier = list.filter((p) => last.time - p.time >= TREND_MIN_MS);
    if (!earlier.length) continue;
    // priemer starších meraní tlmí šum jednotlivých minút
    const before = earlier.reduce((s, p) => s + p.v, 0) / earlier.length;
    if (before - last.v < MIN_DROP) continue;
    hits.push({ name: station.name, lat: station.lat, lon: station.lon, temp: last.v });
  }
  if (!hits.length) return { enabled: true, candidates: 0, sent: 0 };

  const districts = await loadDistricts(origin);
  const coldest = new Map<string, (typeof hits)[number]>();
  for (const h of hits) {
    const okres = resolveOkres(districts, h.lat, h.lon);
    if (!okres) continue;
    const prev = coldest.get(okres);
    if (!prev || prev.temp > h.temp) coldest.set(okres, h);
  }

  const { selectSubscribers, claimPushSlot } = await import("./push-targeting.server");
  let sent = 0;
  for (const [okres, h] of coldest) {
    const subs = await selectSubscribers(supabaseAdmin, "frost", okres);
    if (!subs.length) continue;
    if (!(await claimPushSlot(supabaseAdmin, `SK:frost:${okres}`, SLOT_MINUTES))) continue;
    const temp = h.temp.toFixed(1).replace(".", ",");
    const { sendPushToAll } = await import("./notifications.server");
    const { removed } = await sendPushToAll(subs, {
      title: `Hrozí mráz – okres ${okres}`,
      body: `Pozor, klesá teplota a hrozí mráz. Pri zemi ${temp} °C (stanica ${h.name}).`,
      url: "/pocasie",
    });
    if (removed.length) {
      await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
    }
    sent += subs.length - removed.length;
  }
  return { enabled: true, candidates: coldest.size, sent };
}
