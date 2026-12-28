import { allRows } from "@/lib/all-rows";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { LIGHTNING_WINDOW_MS } from "./lightning-constants";

const STORM_THRESHOLD = 5;
const STORM_COOLDOWN_MS = 30 * 60 * 1000;

/** one strike = same second + ~100 m grid, regardless of which browser reported it */
export function dedupKey(time: number, lat: number, lon: number): string {
  return `${Math.floor(time / 1000)}:${lat.toFixed(3)}:${lon.toFixed(3)}`;
}

type DistrictFeature = {
  properties?: { name?: string };
  geometry?: { type: string; coordinates: unknown };
};

const districtCache = new Map<string, { at: number; features: DistrictFeature[] }>();

/** public origin used as a fallback when the worker cannot fetch its own host */
const PUBLIC_ORIGIN = "https://swsko.sk";

/**
 * Loads the district polygons from the app's own static assets (cached in
 * memory). The internal preview host can reject worker-to-self requests, so the
 * public domain is used as a fallback — without polygons every strike would be
 * stored without a district and storm detection could never trigger.
 */
export async function loadDistricts(
  origin: string,
  file:
    | "sk-districts"
    | "cz-districts"
    | "at-districts"
    | "pl-districts"
    | "hu-districts" = "sk-districts",
): Promise<DistrictFeature[]> {
  const hit = districtCache.get(file);
  if (hit && Date.now() - hit.at < 60 * 60 * 1000 && hit.features.length) return hit.features;
  const origins = [origin, PUBLIC_ORIGIN].filter((o, i, a) => o && a.indexOf(o) === i);
  for (const base of origins) {
    try {
      const res = await fetch(`${base}/data/${file}.geojson`);
      if (!res.ok) continue;
      const json = (await res.json()) as { features?: DistrictFeature[] };
      if (json.features?.length) {
        districtCache.set(file, { at: Date.now(), features: json.features });
        return json.features;
      }
    } catch {
      /* try next origin */
    }
  }
  districtCache.set(file, { at: Date.now(), features: [] });
  return [];
}

function ringContains(ring: number[][], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonContains(coords: number[][][], lon: number, lat: number): boolean {
  if (!coords.length || !ringContains(coords[0], lon, lat)) return false;
  for (let i = 1; i < coords.length; i++) if (ringContains(coords[i], lon, lat)) return false;
  return true;
}

export function resolveOkres(features: DistrictFeature[], lat: number, lon: number): string | null {
  for (const f of features) {
    const geom = f.geometry;
    if (!geom) continue;
    const hit =
      geom.type === "Polygon"
        ? polygonContains(geom.coordinates as number[][][], lon, lat)
        : geom.type === "MultiPolygon"
          ? (geom.coordinates as number[][][][]).some((p) => polygonContains(p, lon, lat))
          : false;
    if (hit) {
      const name = f.properties?.name ?? null;
      return name === "území Hlavního města Prahy" ? "Praha" : name;
    }
  }
  return null;
}

type AdminClient = SupabaseClient<Database>;

/** Resolve districts from trusted polygons, never from browser-supplied names. */
export async function loadLightningDistricts(origin: string) {
  const files = [
    "sk-districts",
    "cz-districts",
    "at-districts",
    "pl-districts",
    "hu-districts",
  ] as const;
  const groups = await Promise.all(files.map((file) => loadDistricts(origin, file)));
  if (groups.some((features) => !features.length))
    throw new Error("Lightning district boundaries unavailable");
  return groups.flat();
}

/** stable key: one automatic report per district per 30-minute bucket */
function autoKey(okres: string): string {
  return `${okres}:${Math.floor(Date.now() / STORM_COOLDOWN_MS)}`;
}

/** ak v okrese 10 minút nepribudol výboj, búrka skončila */
const STORM_QUIET_MS = 10 * 60 * 1000;

/**
 * Zmaže automatické hlásenia o búrke v okresoch, kde už 10 minút nepribudol
 * žiadny výboj, aby hlásenie zmizlo z mapy skôr než po 45 minútach.
 */
async function clearStaleStorms(supabaseAdmin: AdminClient): Promise<number> {
  const quietSince = new Date(Date.now() - STORM_QUIET_MS).toISOString();
  const strikes = await allRows((from, to) =>
    supabaseAdmin
      .from("lightning_strikes")
      .select("okres")
      .gte("struck_at", quietSince)
      .not("okres", "is", null)
      .order("struck_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  const active = new Set(strikes.map((s) => s.okres as string));

  const { data: reports } = await supabaseAdmin
    .from("reports")
    .select("id, okres")
    .eq("is_auto", true)
    .eq("typ_javu", "Búrka")
    .lt("created_at", quietSince);
  const stale = (reports ?? []).filter((r) => !r.okres || !active.has(r.okres)).map((r) => r.id);
  if (!stale.length) return 0;
  await supabaseAdmin.from("reports").delete().in("id", stale);
  return stale.length;
}

export async function detectStorms(supabaseAdmin: AdminClient): Promise<void> {
  const since = new Date(Date.now() - LIGHTNING_WINDOW_MS).toISOString();
  const recent = await allRows((from, to) =>
    supabaseAdmin
      .from("lightning_strikes")
      .select("okres, lat, lon")
      .gte("struck_at", since)
      .not("okres", "is", null)
      .order("struck_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  await clearStaleStorms(supabaseAdmin);
  if (!recent.length) return;

  const byOkres = new Map<string, { count: number; lat: number; lon: number }>();
  for (const row of recent) {
    const name = row.okres as string;
    const entry = byOkres.get(name);
    if (entry) {
      entry.count += 1;
      entry.lat += Number(row.lat);
      entry.lon += Number(row.lon);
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
    .eq("typ_javu", "Búrka")
    .gte("created_at", cooldownSince);
  const blocked = new Set((existing ?? []).map((r) => r.okres));

  const { CZ_DISTRICT_CENTERS } = await import("@/lib/cz-districts");
  const czNames = new Set(CZ_DISTRICT_CENTERS.map((d) => d.name));
  const { AT_DISTRICT_CENTERS } = await import("@/lib/at-districts");
  const atNames = new Set(AT_DISTRICT_CENTERS.map((d) => d.name));
  const { PL_DISTRICT_CENTERS } = await import("@/lib/pl-districts");
  const plNames = new Set(PL_DISTRICT_CENTERS.map((d) => d.name));
  const { HU_DISTRICT_CENTERS } = await import("@/lib/hu-districts");
  const huNames = new Set(HU_DISTRICT_CENTERS.map((d) => d.name));

  const stormFlashes = new Map<string, Array<{ place: string; count: number; url: string }>>();
  try {
    for (const [okres, info] of hot) {
      const severeStorm = info.count >= STORM_THRESHOLD * 3;
      // okres s čerstvým hlásením búrky preskočíme – okrem zosilnenia na silnú búrku,
      // ktorá upozorní (len push a zvonček) aj počas blokovania
      const escalation = blocked.has(okres);
      if (escalation && !severeStorm) continue;
      const cLat = info.lat / info.count;
      const cLon = info.lon / info.count;
      const isCz = czNames.has(okres);
      const isAt = !isCz && atNames.has(okres);
      const isPl = !isCz && !isAt && plNames.has(okres);
      const isHu = !isCz && !isAt && !isPl && huNames.has(okres);
      const country = isCz ? "CZ" : isAt ? "AT" : isPl ? "PL" : isHu ? "HU" : "SK";
      const url = country === "SK" ? "/blesky" : `/${country.toLowerCase()}/blesky`;
      let place = okres;
      let placeLabel = okres;
      if (country === "SK" && !escalation) {
        const { describePlace } = await import("@/lib/obce.server");
        place = await describePlace(PUBLIC_ORIGIN, cLat, cLon, okres);
        placeLabel = place.replace(/\s*\(okres .*\)$/, "");
      }
      if (!escalation) {
        const { data: inserted, error: insertError } = await supabaseAdmin
          .from("reports")
          .upsert(
            {
              typ_javu: "Búrka",
              lokalita: placeLabel || okres,
              okres,
              text_hlasenia: `Búrka — ${place}, ${info.count} výbojov za posledných 15 minút.`,
              author_id: null,
              author_name: "SWS",
              lat: cLat,
              lon: cLon,
              is_auto: true,
              country,
              auto_key: autoKey(okres),
            },
            { onConflict: "auto_key", ignoreDuplicates: true },
          )
          .select("id");
        if (insertError)
          throw new Error(`Automatic report insert failed for ${okres}: ${insertError.message}`);
        if (!inserted?.length) continue;
        blocked.add(okres);

        // flash správy zbierame po krajinách – viac búrok naraz pôjde ako jedna správa
        const list = stormFlashes.get(country) ?? [];
        list.push({ place, count: info.count, url });
        stormFlashes.set(country, list);
      }

      // push najviac raz za slot; silná búrka má vlastný slot (zosilnenie upozorní znova)
      const { selectSubscribers, claimPushSlot } = await import("./push-targeting.server");
      if (severeStorm) {
        if (!(await claimPushSlot(supabaseAdmin, `${country}:storm-severe:${okres}`, 60))) continue;
        await claimPushSlot(supabaseAdmin, `${country}:storm:${okres}`, 120);
      } else if (!(await claimPushSlot(supabaseAdmin, `${country}:storm:${okres}`, 120))) continue;

      // bell entry for everyone + targeted push for users who follow this district
      const title = `${severeStorm ? "Silná búrka" : "Búrka"} v okrese ${okres}${country === "SK" ? "" : ` (${country})`}`;
      const body = `${info.count} výbojov za posledných 15 minút.`;
      await supabaseAdmin.from("notifications").insert({
        type: "storm",
        title,
        body,
        url,
      });

      try {
        // district-targeted; users with "storm alerts from all of Slovakia" are
        // included by selectSubscribers itself
        const subs = await selectSubscribers(supabaseAdmin, "storm", okres, {
          // „Búrky z celého Slovenska" platí len pre SK; v ostatných krajinách
          // ostáva prísne okresové cielenie
          ignoreAllOkresy: country !== "SK",
          country,
          severe: severeStorm,
        });
        if (subs.length) {
          const { sendPushToAll } = await import("./notifications.server");
          const { removed } = await sendPushToAll(subs, { title, body, url }, { area: okres });
          if (removed.length) {
            await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
          }
        }
      } catch (pushError) {
        console.error("storm push failed", pushError);
      }
    }
  } finally {
    await insertStormFlashes(supabaseAdmin, stormFlashes);
  }
}

/** Jedna flash správa na krajinu: jedna búrka s počtom výbojov, viac búrok ako zoznam miest. */
export function stormFlashMessage(items: Array<{ place: string; count: number }>): string {
  const sorted = [...items].sort((a, b) => b.count - a.count);
  if (sorted.length === 1) {
    return `Búrka — ${sorted[0].place}, ${sorted[0].count} výbojov za posledných 15 minút.`;
  }
  const total = sorted.reduce((sum, i) => sum + i.count, 0);
  const shown = sorted.slice(0, 4).map((i) => i.place.replace(/\s*\(okres .*\)$/, ""));
  const more = sorted.length > shown.length ? ` a ďalšie (${sorted.length - shown.length})` : "";
  return `Búrky — ${shown.join(", ")}${more}, spolu ${total} výbojov za posledných 15 minút.`;
}

async function insertStormFlashes(
  supabaseAdmin: AdminClient,
  byCountry: Map<string, Array<{ place: string; count: number; url: string }>>,
) {
  for (const [country, items] of byCountry) {
    const { error } = await supabaseAdmin.from("flash_news").insert({
      message: stormFlashMessage(items),
      severity: items.some((i) => i.count >= STORM_THRESHOLD * 3) ? "danger" : "warning",
      is_active: true,
      country,
      // odkaz na mapu bleskov krajiny, kde búrku naozaj vidno (výrez SR a okolia ju nemusí zachytiť)
      link: items[0].url,
      author_name: "SWS",
      expires_at: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
    });
    if (error) console.error(`Automatic flash news insert failed for ${country}`, error.message);
  }
}
