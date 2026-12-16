import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { StationReading } from "./station-types";
import type { CountryCode } from "./countries";
import { HEAT_THRESHOLD_C } from "./heat-constants";
import { WIND_LEVELS, freshForAlert, toKmh, windLevel } from "./wind-constants";

type AdminClient = SupabaseClient<Database>;

/** jedno automatické hlásenie na okres a jav za 45 minút */
const COOLDOWN_MS = 45 * 60 * 1000;

/** Nastavenie jednej krajiny – všetko ostatné je pre AT, CZ, HU a PL rovnaké. */
export type ForeignAutoConfig = {
  /** kód krajiny v DB */
  country: Exclude<CountryCode, "SK">;
  /** skratka v nadpise pushu, napr. „ČR" */
  label: string;
  timeZone: string;
  /** nad touto výškou sa stanica neberie pre upozornenia na vietor ani horúčavu */
  maxElev: number;
  stations: readonly { id: string; okres: string }[];
  fetchReadings: () => Promise<StationReading[]>;
};

type Row = {
  id: string;
  name: string;
  okres: string;
  temp: number;
  gust: number | null;
  lat: number;
  lon: number;
  alt: number;
  obsTime: string;
};

function autoKey(country: CountryCode, kind: string, okres: string): string {
  return `${country.toLowerCase()}:${kind}:${okres}:${Math.floor(Date.now() / COOLDOWN_MS)}`;
}

function localTime(iso: string, timeZone: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : ` o ${d.toLocaleTimeString("sk-SK", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone,
      })}`;
}

async function blockedOkresy(
  supabaseAdmin: AdminClient,
  country: CountryCode,
  typ: string,
  names: Set<string>,
): Promise<Set<string>> {
  const since = new Date(Date.now() - COOLDOWN_MS).toISOString();
  const { data } = await supabaseAdmin
    .from("reports")
    .select("okres")
    .eq("country", country)
    .eq("is_auto", true)
    .eq("typ_javu", typ)
    .gte("created_at", since);
  return new Set((data ?? []).map((r) => r.okres).filter((o): o is string => !!o && names.has(o)));
}

async function insertReport(
  supabaseAdmin: AdminClient,
  country: CountryCode,
  kind: string,
  typ: string,
  r: Row,
  text: string,
): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("reports")
    .upsert(
      {
        typ_javu: typ,
        lokalita: r.name,
        okres: r.okres,
        text_hlasenia: text,
        author_id: null,
        author_name: "SWS",
        lat: r.lat,
        lon: r.lon,
        is_auto: true,
        country,
        auto_key: autoKey(country, kind, r.okres),
      },
      { onConflict: "auto_key", ignoreDuplicates: true },
    )
    .select("id");
  if (error)
    throw new Error(`${country} ${kind} report insert failed for ${r.okres}: ${error.message}`);
  return !!data?.length;
}

/** Slot pre upozornenie na vietor; nebezpečný vietor má vlastný (zosilnenie upozorní znova). */
async function claimWindSlot(
  supabaseAdmin: AdminClient,
  country: CountryCode,
  okres: string,
  danger: boolean,
): Promise<boolean> {
  const { claimPushSlot } = await import("./push-targeting.server");
  if (danger) {
    if (!(await claimPushSlot(supabaseAdmin, `${country}:wind-danger:${okres}`, 60))) return false;
    await claimPushSlot(supabaseAdmin, `${country}:wind:${okres}`, 180);
    return true;
  }
  return claimPushSlot(supabaseAdmin, `${country}:wind:${okres}`, 180);
}

/** Zvonček + cielený push pre upozornenia v susednej krajine. */
async function notify(
  supabaseAdmin: AdminClient,
  country: CountryCode,
  kind: "wind" | "storm",
  okres: string,
  content: { title: string; body: string; url: string },
  severe: boolean,
): Promise<void> {
  await supabaseAdmin.from("notifications").insert({
    type: kind,
    title: content.title,
    body: content.body,
    url: content.url,
  });
  try {
    const { selectSubscribers, claimPushSlot } = await import("./push-targeting.server");
    if (
      kind !== "wind" &&
      !(await claimPushSlot(supabaseAdmin, `${country}:${kind}:${okres}`, severe ? 60 : 180))
    )
      return;
    const subs = await selectSubscribers(supabaseAdmin, kind, okres, { severe, country });
    if (!subs.length) return;
    const { sendPushToAll } = await import("./notifications.server");
    const { removed } = await sendPushToAll(subs, content, { area: okres });
    if (removed.length) await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
  } catch (error) {
    console.error(`${country.toLowerCase()} push failed`, error);
  }
}

/**
 * Automatické javy pre susednú krajinu z meraní jej staníc: silný vietor (hlásenie, flash news
 * a push) a vysoké teploty (len hlásenie do mapy). Beží spolu s pollerom
 * staníc danej krajiny, teda raz za 30 minút.
 */
export async function detectForeignWeather(
  cfg: ForeignAutoConfig,
  supabaseAdmin: AdminClient,
  input?: StationReading[],
): Promise<{ wind: number; frost: number; heat: number }> {
  const { country, timeZone, maxElev } = cfg;
  const OKRES_BY_ID = new Map(cfg.stations.map((s) => [s.id, s.okres]));
  const when = (iso: string) => localTime(iso, timeZone);
  const path = `/${country.toLowerCase()}/vietor`;
  const readings = input ?? (await cfg.fetchReadings());
  const rows: Row[] = readings
    .filter((r) => r.lat != null && r.lon != null && OKRES_BY_ID.get(r.id))
    .map((r) => ({
      id: r.id,
      name: r.name,
      okres: OKRES_BY_ID.get(r.id)!,
      temp: r.temp,
      gust: r.gust ?? null,
      lat: r.lat!,
      lon: r.lon!,
      alt: r.alt ?? 0,
      obsTime: r.obsTime,
    }));
  if (!rows.length) return { wind: 0, frost: 0, heat: 0 };

  const names = new Set(rows.map((r) => r.okres));
  const pick = (source: Row[], better: (a: Row, b: Row) => boolean): Map<string, Row> => {
    const out = new Map<string, Row>();
    for (const r of source) {
      const prev = out.get(r.okres);
      if (!prev || better(r, prev)) out.set(r.okres, r);
    }
    return out;
  };

  // vietor
  let wind = 0;
  const gusty = pick(
    rows.filter((r) => (r.gust ?? 0) >= WIND_LEVELS.report),
    (a, b) => (a.gust ?? 0) > (b.gust ?? 0),
  );
  if (gusty.size) {
    const blocked = await blockedOkresy(supabaseAdmin, country, "Silný vietor", names);
    for (const [okres, r] of gusty) {
      const level = windLevel(r.gust ?? 0);
      if (level === "none") continue;
      const kmh = toKmh(r.gust ?? 0);
      const text = `Silný vietor — ${r.name} — nárazy ${kmh} km/h${when(r.obsTime)}.`;
      // hlásenie do mapy najviac raz za 45 min, zosilnenie vetra však upozorní aj tak
      if (!blocked.has(okres)) {
        if (await insertReport(supabaseAdmin, country, "vietor", "Silný vietor", r, text)) wind++;
        blocked.add(okres);
      }
    }
    // Upozornenie (flash news + push) len z čerstvých meraní nížinných staníc –
    // vrcholy hôr fúkajú takmer stále a ľudí v dolinách by zbytočne strašili.
    const valley = pick(
      rows.filter(
        (r) => (r.gust ?? 0) >= WIND_LEVELS.warning && r.alt < maxElev && freshForAlert(r.obsTime),
      ),
      (a, b) => (a.gust ?? 0) > (b.gust ?? 0),
    );
    for (const [okres, r] of valley) {
      const level = windLevel(r.gust ?? 0);
      const kmh = toKmh(r.gust ?? 0);
      const text = `Silný vietor — ${r.name} — nárazy ${kmh} km/h${when(r.obsTime)}.`;
      if (!(await claimWindSlot(supabaseAdmin, country, okres, level === "danger"))) continue;

      await supabaseAdmin.from("flash_news").insert({
        message: text,
        country,
        severity: level === "danger" ? "danger" : "warning",
        is_active: true,
        author_name: "SWS",
        link: path,
        expires_at: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
      });
      await notify(
        supabaseAdmin,
        country,
        "wind",
        okres,
        {
          title: `Silný vietor — ${r.name} (${cfg.label})`,
          body: `Nárazy ${kmh} km/h${when(r.obsTime)}.`,
          url: path,
        },
        level === "danger",
      );
    }
  }

  // horúčava len z nížinných staníc
  const ranked = rows.filter((r) => r.alt < maxElev);

  // Mráz sa do mapy automaticky nepridáva – upozornenie na mráz chodí len ako push (frost-push).
  const frost = 0;

  let heat = 0;
  const hot = pick(
    ranked.filter((r) => r.temp >= HEAT_THRESHOLD_C),
    (a, b) => a.temp > b.temp,
  );
  if (hot.size) {
    const blocked = await blockedOkresy(supabaseAdmin, country, "Vysoké teploty", names);
    for (const [okres, r] of hot) {
      if (blocked.has(okres)) continue;
      const temp = r.temp.toFixed(1).replace(".", ",");
      const text = `Vysoká teplota vzduchu v okrese ${okres} — ${temp} °C, stanica ${r.name}.`;
      if (await insertReport(supabaseAdmin, country, "teplota", "Vysoké teploty", r, text)) {
        blocked.add(okres);
        heat++;
      }
    }
  }

  return { wind, frost, heat };
}
