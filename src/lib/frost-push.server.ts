import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SHMU_STATION_MAP } from "./shmu-stations";
import { fetchShmuRowsWindow } from "./shmu-current.server";
import { loadDistricts, resolveOkres } from "./lightning.server";
import { OKRES_NEIGHBORS } from "./okres-neighbors";
import { FROST_PUSH_KEY, parseFrostPushSettings } from "./frost-push-settings";

type AdminClient = SupabaseClient<Database>;

/** Posledné meranie nesmie byť staršie (SHMÚ publikuje s ~10 min oneskorením). */
const MAX_AGE_MS = 30 * 60_000;
/** Pokles porovnávame s meraním spred aspoň 40 minút. */
const TREND_MIN_MS = 40 * 60_000;
/** Ak teplota za ten čas stúpla o viac ako toľko °C, mráz už nehrozí (ráno sa otepľuje). */
const MAX_RISE = 0.3;
/** Ako dlho push služba drží upozornenie na mráz pre telefón, ktorý práve spí (3 h). */
export const FROST_PUSH_TTL = 3 * 3600;
const deg = (v: number) => `${v.toFixed(1).replace(".", ",").replace("-", "−")} °C`;

/** Text upozornenia: pri zemi býva chladnejšie než vo vzduchu, preto uvádzame obe teploty. */
export function frostPushText(okres: string, station: string, ground: number, air: number | null) {
  // mrzne aj vo výške 2 m → nejde už len o prízemný mráz
  const everywhere = air != null && air <= 0;
  return {
    title: `${everywhere ? "Mráz" : "Hrozí prízemný mráz"} – okres ${okres}`,
    body:
      `Pri zemi ${deg(ground)}${air != null ? `, vo vzduchu ${deg(air)}` : ""} (stanica ${station}). ` +
      "Pozor na námrazu na autách a rastlinách.",
  };
}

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
  const byStation = new Map<number, Array<{ time: number; v: number; air: number | null }>>();
  for (const r of rows) {
    if (r.tprz == null || r.tprz < -40 || r.tprz > 45) continue;
    const list = byStation.get(r.ind) ?? [];
    list.push({ time: r.time, v: r.tprz, air: r.t });
    byStation.set(r.ind, list);
  }

  const now = Date.now();
  const hits: Array<{ name: string; lat: number; lon: number; temp: number; air: number | null }> =
    [];
  for (const [ind, list] of byStation) {
    const station = SHMU_STATION_MAP[ind];
    if (!station) continue;
    list.sort((a, b) => a.time - b.time);
    const last = list[list.length - 1]!;
    if (now - last.time > MAX_AGE_MS || last.v > cfg.threshold) continue;
    const earlier = list.filter((p) => last.time - p.time >= TREND_MIN_MS);
    // priemer starších meraní tlmí šum jednotlivých minút; upozorníme hneď pri
    // dosiahnutí prahu – stačí, že teplota nestúpa (nečakáme na ďalší pokles)
    if (earlier.length) {
      const before = earlier.reduce((s, p) => s + p.v, 0) / earlier.length;
      if (last.v - before > MAX_RISE) continue;
    }
    hits.push({
      name: station.name,
      lat: station.lat,
      lon: station.lon,
      temp: last.v,
      air: last.air,
    });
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
  // Okresy bez stanice SHMÚ (napr. Bytča, Galanta, Levoča) preberú najchladnejšiu
  // stanicu zo susedných okresov.
  const withStation = new Set<string>();
  for (const ind of byStation.keys()) {
    const st = SHMU_STATION_MAP[ind];
    const okres = st ? resolveOkres(districts, st.lat, st.lon) : null;
    if (okres) withStation.add(okres);
  }
  const direct = [...coldest.entries()];
  for (const okres of Object.keys(OKRES_NEIGHBORS)) {
    if (withStation.has(okres) || coldest.has(okres)) continue;
    const near = OKRES_NEIGHBORS[okres] ?? [];
    let best: (typeof hits)[number] | undefined;
    for (const [o, h] of direct) if (near.includes(o) && (!best || h.temp < best.temp)) best = h;
    if (best) coldest.set(okres, best);
  }

  const { selectSubscribers, claimPushSlot } = await import("./push-targeting.server");
  let sent = 0;
  for (const [okres, h] of coldest) {
    const subs = await selectSubscribers(supabaseAdmin, "frost", okres);
    if (!subs.length) continue;
    if (!(await claimPushSlot(supabaseAdmin, `SK:frost:${okres}`, SLOT_MINUTES))) continue;
    const { sendPushToAll } = await import("./notifications.server");
    const { sent: delivered, removed } = await sendPushToAll(
      subs,
      {
        ...frostPushText(okres, h.name, h.temp, h.air),
        url: "/pocasie",
      },
      // oneskorené varovanie o mraze má ešte zmysel; búrka a vietor ostávajú pri 30 minútach
      { urgency: "high", ttl: FROST_PUSH_TTL, area: okres },
    );
    if (removed.length) {
      await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
    }
    sent += delivered;
  }
  return { enabled: true, candidates: coldest.size, sent };
}
