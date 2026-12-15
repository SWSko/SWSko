import type { SupabaseClient } from "@supabase/supabase-js";
import type { FeatureCollection } from "geojson";
import type { Database } from "@/integrations/supabase/types";
import type { CountryCode } from "@/lib/countries";
import {
  fetchQuakes,
  fmtMag,
  placeQuakes,
  quakeCountryFeatures,
  quakePlace,
  type PlacedQuake,
} from "@/lib/earthquakes";

type AdminClient = SupabaseClient<Database>;

/** Najmenšia magnitúda pre push podľa krajiny epicentra (v Poľsku veľa otrasov z baní). */
export const QUAKE_PUSH_MIN: Record<CountryCode, number> = {
  SK: 2.5,
  CZ: 3,
  AT: 3,
  HU: 3,
  PL: 3.5,
};
/** Od tejto magnitúdy ide push používateľom zo všetkých piatich krajín. */
export const QUAKE_PUSH_STRONG = 4.5;
/** Staršie otrasy už neposielame (EMSC zverejňuje do ~15 min, beh je každých 10 min). */
const MAX_AGE_MS = 2 * 3600_000;
/** Push služba drží upozornenie pre spiaci telefón 2 h. */
const QUAKE_PUSH_TTL = 2 * 3600;

/** Otrasy, o ktorých sa posiela push (pomocou krajiny epicentra alebo najbližšej krajiny). */
export function quakesToNotify(quakes: PlacedQuake[], now = Date.now()): PlacedQuake[] {
  return quakes.filter((q) => {
    const c = q.country ?? q.near;
    return !!c && now - q.time <= MAX_AGE_MS && q.mag >= QUAKE_PUSH_MIN[c];
  });
}

let geoCache: { at: number; geo: FeatureCollection } | null = null;
async function loadCountries(origin: string): Promise<FeatureCollection | null> {
  if (geoCache && Date.now() - geoCache.at < 24 * 3600_000) return geoCache.geo;
  try {
    const res = await fetch(`${origin.replace(/\/$/, "")}/data/eu-countries.geojson`);
    if (!res.ok) return geoCache?.geo ?? null;
    geoCache = { at: Date.now(), geo: (await res.json()) as FeatureCollection };
    return geoCache.geo;
  } catch {
    return geoCache?.geo ?? null;
  }
}

const timeFmt = new Intl.DateTimeFormat("sk-SK", {
  timeZone: "Europe/Bratislava",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/**
 * Push o novom zemetrasení v SR, CZ, AT, PL, HU (alebo do 30 km za hranicou).
 * Len prihláseným so zapnutým notif_quake, podľa krajiny; silné otrasy všetkým.
 * Každý otras najviac raz (push_cooldowns).
 */
export async function detectQuakePush(
  supabaseAdmin: AdminClient,
  origin: string,
): Promise<{ candidates: number; sent: number }> {
  const min = Math.min(...Object.values(QUAKE_PUSH_MIN));
  // 1 deň stačí, filter veku je v quakesToNotify
  const quakes = (await fetchQuakes(1, min)).filter((q) => Date.now() - q.time <= MAX_AGE_MS);
  if (!quakes.length) return { candidates: 0, sent: 0 };
  const geo = await loadCountries(origin);
  if (!geo) return { candidates: 0, sent: 0 };
  const hits = quakesToNotify(placeQuakes(quakes, quakeCountryFeatures(geo)));
  if (!hits.length) return { candidates: 0, sent: 0 };

  const { loadObce } = await import("./obce.server");
  const obce = hits.some((q) => (q.country ?? q.near) === "SK") ? await loadObce(origin) : [];
  const { selectSubscribers, claimPushSlot } = await import("./push-targeting.server");
  const { sendPushToAll } = await import("./notifications.server");

  let sent = 0;
  for (const q of hits) {
    const country = (q.country ?? q.near)!;
    const strong = q.mag >= QUAKE_PUSH_STRONG;
    const subs = await selectSubscribers(supabaseAdmin, "quake", null, {
      country,
      anyCountry: strong,
      severe: q.mag >= 4,
    });
    if (!subs.length) continue;
    if (!(await claimPushSlot(supabaseAdmin, `${country}:quake:${q.id}`, 7 * 24 * 60))) continue;
    const place = quakePlace(q, obce);
    // otras za hranicou: pri SR obec, inak „pri hranici – krajina“ už v popise miesta
    const title = `Zemetrasenie M ${fmtMag(q.mag)} – ${place}`;
    const { sent: delivered, removed } = await sendPushToAll(
      subs,
      {
        title,
        body: `O ${timeFmt.format(q.time)}, hĺbka ${Math.round(q.depth)} km.${
          q.felt ? " Ľudia ho pocítili." : ""
        } Podrobnosti a mapa otrasov na SWS.`,
        url: "/zemetrasenia",
      },
      { urgency: "high", ttl: QUAKE_PUSH_TTL },
    );
    if (removed.length) {
      await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
    }
    sent += delivered;
  }
  return { candidates: hits.length, sent };
}
