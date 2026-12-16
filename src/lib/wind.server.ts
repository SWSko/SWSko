import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { loadDistricts, resolveOkres } from "./lightning.server";
import { fetchLatestGusts, type GustReading } from "./shmu-wind.server";
import { WIND_LEVELS, freshForAlert, toKmh, windLevel } from "./wind-constants";
import { isMountainStation } from "./shmu-stations";

type AdminClient = SupabaseClient<Database>;

/** jedno automatické hlásenie o vetre na okres za 45 minút */
const WIND_COOLDOWN_MS = 45 * 60 * 1000;

function autoKey(okres: string): string {
  return `vietor:${okres}:${Math.floor(Date.now() / WIND_COOLDOWN_MS)}`;
}

function gustDedupKey(g: GustReading): string {
  return `${g.stationId}:${g.measuredAt}`;
}

/**
 * Načíta posledné nárazy vetra zo SHMÚ, uloží tie nad prahom a vytvorí
 * automatické hlásenie, flash news a upozornenia podľa sily vetra.
 */
export async function detectWind(
  supabaseAdmin: AdminClient,
  origin: string,
): Promise<{ stored: number; alerts: number }> {
  const gusts = (await fetchLatestGusts()).filter((g) => g.gust >= WIND_LEVELS.report);
  if (!gusts.length) return { stored: 0, alerts: 0 };

  const districts = await loadDistricts(origin);
  const withOkres = gusts.map((g) => ({
    ...g,
    okres: resolveOkres(districts, g.lat, g.lon),
  }));

  const { error: insertError } = await supabaseAdmin.from("wind_gusts").upsert(
    withOkres.map((g) => ({
      station_id: g.stationId,
      station_name: g.name,
      lat: g.lat,
      lon: g.lon,
      okres: g.okres,
      gust: g.gust,
      measured_at: g.measuredAt,
      dedup_key: gustDedupKey(g),
    })),
    { onConflict: "dedup_key", ignoreDuplicates: true },
  );
  if (insertError) throw new Error(`Wind gust insert failed: ${insertError.message}`);

  // najsilnejší náraz na okres
  const strongest = new Map<string, (typeof withOkres)[number]>();
  for (const g of withOkres) {
    if (!g.okres) continue;
    const prev = strongest.get(g.okres);
    if (!prev || prev.gust < g.gust) strongest.set(g.okres, g);
  }
  if (!strongest.size) return { stored: withOkres.length, alerts: 0 };

  const cooldownSince = new Date(Date.now() - WIND_COOLDOWN_MS).toISOString();
  const { data: existing } = await supabaseAdmin
    .from("reports")
    .select("okres")
    .eq("is_auto", true)
    .eq("typ_javu", "Silný vietor")
    .gte("created_at", cooldownSince);
  const blocked = new Set((existing ?? []).map((r) => r.okres));

  let alerts = 0;
  for (const [okres, g] of strongest) {
    const level = windLevel(g.gust);
    if (level === "none") continue;
    const kmh = toKmh(g.gust);
    const measured = new Date(g.measuredAt);
    const stamp = Number.isNaN(measured.getTime())
      ? ""
      : ` o ${measured.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava" })}`;
    const text = `Silný vietor — ${g.name} — nárazy ${kmh} km/h${stamp}.`;

    // Hlásenie do mapy najviac raz za 45 min; zosilnenie (napr. z 54 na 80 km/h)
    // však upozornenie pošle, aj keď hlásenie v okrese už je.
    if (!blocked.has(okres)) {
      const { data: inserted, error: reportError } = await supabaseAdmin
        .from("reports")
        .upsert(
          {
            typ_javu: "Silný vietor",
            lokalita: g.name,
            okres,
            text_hlasenia: text,
            author_id: null,
            author_name: "SWS",
            lat: g.lat,
            lon: g.lon,
            is_auto: true,
            auto_key: autoKey(okres),
          },
          { onConflict: "auto_key", ignoreDuplicates: true },
        )
        .select("id");
      if (reportError)
        throw new Error(`Wind report insert failed for ${okres}: ${reportError.message}`);
      blocked.add(okres);
      if (inserted?.length) alerts++;
    }
  }

  // Upozornenie (flash + zvonček + push) len z čerstvých meraní nížinných staníc –
  // vrcholy (Chopok, Lomnický štít) fúkajú takmer stále a dolinu by zbytočne strašili.
  const valley = new Map<string, (typeof withOkres)[number]>();
  for (const g of withOkres) {
    if (!g.okres || isMountainStation(g.name) || !freshForAlert(g.measuredAt)) continue;
    const prev = valley.get(g.okres);
    if (!prev || prev.gust < g.gust) valley.set(g.okres, g);
  }
  for (const [okres, g] of valley) {
    const level = windLevel(g.gust);
    if (level === "none" || level === "report") continue;
    const kmh = toKmh(g.gust);
    const measured = new Date(g.measuredAt);
    const stamp = ` o ${measured.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava" })}`;
    const text = `Silný vietor — ${g.name} — nárazy ${kmh} km/h${stamp}.`;
    // flash + zvonček + push najviac raz za slot; nebezpečný vietor má vlastný slot
    const { selectSubscribers, claimPushSlot } = await import("./push-targeting.server");
    if (level === "danger") {
      if (!(await claimPushSlot(supabaseAdmin, `SK:wind-danger:${okres}`, 60))) continue;
      // po nebezpečnom vetre už nechodí slabšie upozornenie z toho istého okresu
      await claimPushSlot(supabaseAdmin, `SK:wind:${okres}`, 180);
    } else if (!(await claimPushSlot(supabaseAdmin, `SK:wind:${okres}`, 180))) continue;

    const { error: flashError } = await supabaseAdmin.from("flash_news").insert({
      message: text,
      severity: level === "danger" ? "danger" : "warning",
      is_active: true,
      author_name: "SWS",
      country: "SK",
      link: "/vietor",
      expires_at: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
    });
    if (flashError)
      throw new Error(`Wind flash news insert failed for ${okres}: ${flashError.message}`);

    const title = `Silný vietor — ${g.name}`;
    const body = `Nárazy ${kmh} km/h${stamp}.`;
    await supabaseAdmin.from("notifications").insert({
      type: "wind",
      title,
      body,
      url: "/vietor",
    });

    try {
      const subs = await selectSubscribers(supabaseAdmin, "wind", okres, {
        severe: level === "danger",
      });
      if (subs.length) {
        const { sendPushToAll } = await import("./notifications.server");
        const { removed } = await sendPushToAll(
          subs,
          { title, body, url: "/vietor" },
          { area: okres },
        );
        if (removed.length) {
          await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
        }
      }
    } catch (pushError) {
      console.error("wind push failed", pushError);
    }
  }

  return { stored: withOkres.length, alerts };
}
