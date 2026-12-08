import { cached } from "@/lib/server-cache";
import { findDistrict } from "@/lib/district-lookup";
import { fetchNowcast } from "@/lib/nowcast.data";
import type { CountryCode } from "@/lib/countries";
import { COUNTRIES } from "@/lib/countries";

/** Kľúč cache po 15 minútach — nowcast sa pre okres počíta raz za beh. */
function slotKey(now = new Date()): string {
  return String(Math.floor(now.getTime() / (15 * 60_000)));
}

function intensityWord(mmH: number): string {
  if (mmH >= 7) return "silné";
  if (mmH >= 2) return "stredné";
  return "slabé";
}

/**
 * Krátkodobé upozornenie na blížiace sa zrážky. Prejde okresy, v ktorých majú
 * používatelia zapnuté upozornenia, opýta sa predpoveče minutely_15 a pošle
 * push, keď zrážky majú začať do ~45 minút (a teraz neprší).
 */
export async function runNowcastPoll(): Promise<Record<string, unknown>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: profiles, error } = await supabaseAdmin
    .from("profiles")
    .select("home_okres, home_country, favorite_places")
    .eq("notif_rain_nowcast", true)
    .limit(5000);
  if (error) throw new Error(`profiles select failed: ${error.message}`);

  // Domovský okres aj okresy obľúbených miest.
  const districts = new Map<string, { okres: string; country: CountryCode }>();
  const add = (okres: unknown, rawCountry: unknown) => {
    const country = ((rawCountry as CountryCode | null) ?? "SK") as CountryCode;
    // Slovensko rieši radar a stanice SHMÚ (rain-alerts.server.ts v precip-poll).
    if (typeof okres !== "string" || !okres || !(country in COUNTRIES) || country === "SK") return;
    districts.set(`${country}:${okres}`, { okres, country });
  };
  const { resolvePlaces, resolvePlaceOkres } = await import("./place-okres.server");
  for (const p of profiles ?? []) {
    add(await resolvePlaceOkres(p.home_country, null, p.home_okres), p.home_country);
    const places = Array.isArray(p.favorite_places)
      ? await resolvePlaces(p.favorite_places as { name?: string; okres?: string; country?: string }[])
      : [];
    for (const pl of places) add(pl?.okres, pl?.country);
  }

  let checked = 0;
  let alerted = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const { okres, country } of districts.values()) {
    const center = findDistrict(country, okres);
    if (!center) continue;
    try {
      const nowcast = await cached(
        `nowcast:${country}:${center.name}:${slotKey()}`,
        15 * 60_000,
        () => fetchNowcast(center),
      );
      checked++;
      if (nowcast.rainingNow || nowcast.startsInMin === null || nowcast.startsInMin > 45) {
        continue;
      }

      const { selectSubscribers, claimPushSlot } = await import("./push-targeting.server");
      if (
        !(await claimPushSlot(supabaseAdmin, `${country}:nowcast:${okres}`, 180))
      ) {
        skipped++;
        continue;
      }

      const severe = nowcast.peakMmH >= 7;
      const mins = Math.max(5, Math.round(nowcast.startsInMin / 5) * 5);
      const title = `Blížia sa zrážky — ${okres}`;
      const body = `Za približne ${mins} minút sa v okrese ${okres} očakávajú ${intensityWord(nowcast.peakMmH)} zrážky.`;

      await supabaseAdmin.from("notifications").insert({
        type: "report",
        title,
        body,
        url: "/zrazky",
      });

      const subs = await selectSubscribers(supabaseAdmin, "nowcast", okres, {
        severe,
        country,
      });
      if (subs.length) {
        const { sendPushToAll } = await import("./notifications.server");
        const { removed } = await sendPushToAll(subs, { title, body, url: "/zrazky" });
        if (removed.length) {
          await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
        }
      }
      alerted++;
    } catch (e) {
      // Open-Meteo limit alebo výpadok — beh neprerušíme, len zaznamenáme.
      errors.push(`${country}:${okres}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { districts: districts.size, checked, alerted, skipped, errors: errors.slice(0, 10) };
}
