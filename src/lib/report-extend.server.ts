import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { StationReading } from "./station-types";
import { distanceKm } from "./earthquakes";
import { isMountainStation } from "./shmu-stations";
import { EXTENDABLE_JAV, extendedUntil, reportExpiresAt } from "./report-validity";

type AdminClient = SupabaseClient<Database>;

/** Stanica musí byť do takejto vzdialenosti od miesta hlásenia. */
export const STATION_RADIUS_KM = 15;
/** Kontrolujú sa hlásenia, ktorým platnosť skončí najneskôr o toľko (poller beží raz za 10–30 min). */
const CHECK_AHEAD_MS = 35 * 60 * 1000;
/** Meranie staršie ako toto sa neberie. */
const MAX_READING_AGE_MS = 40 * 60 * 1000;

type ReportRow = {
  id: string;
  typ_javu: string;
  lat: number | null;
  lon: number | null;
  created_at: string;
  valid_until: string | null;
  confirm_count: number;
};

const fmt = (n: number) => n.toLocaleString("sk-SK", { maximumFractionDigits: 1 });

/** Hmla: dohľadnosť pod 1 km, alebo pod 2 km pri vlhkosti aspoň 95 %. */
export function fogEvidence(r: StationReading): string | null {
  const vis = r.visibility;
  if (vis == null) return null;
  if (vis < 1000 || (vis < 2000 && (r.humidity ?? 0) >= 95)) {
    return `dohľadnosť ${vis >= 1000 ? `${fmt(vis / 1000)} km` : `${Math.round(vis)} m`}`;
  }
  return null;
}

/** Poľadovica: mráz a vlhko (zrážky alebo vlhkosť aspoň 90 %). */
export function iceEvidence(r: StationReading): string | null {
  if (r.temp > 0) return null;
  const wet = (r.rain ?? 0) > 0 || (r.humidity ?? 0) >= 90;
  return wet ? `${fmt(r.temp)} °C, vlhkosť ${Math.round(r.humidity ?? 0)} %` : null;
}

const EVIDENCE: Record<string, (r: StationReading) => string | null> = {
  Hmla: fogEvidence,
  Poľadovica: iceEvidence,
};

/** Meria najbližšia vhodná stanica, že jav trvá? Vráti text pre popis, inak null. */
export function stationConfirms(
  typ: string,
  lat: number,
  lon: number,
  readings: StationReading[],
  now = Date.now(),
): string | null {
  const check = EVIDENCE[typ];
  if (!check) return null;
  const near = readings
    .filter(
      (s) =>
        s.lat != null &&
        s.lon != null &&
        !isMountainStation(s.name) &&
        now - Date.parse(s.obsTime) <= MAX_READING_AGE_MS &&
        // hmlu vie potvrdiť len stanica, ktorá meria dohľadnosť
        (typ !== "Hmla" || s.visibility != null),
    )
    .map((s) => ({ s, d: distanceKm(lat, lon, s.lat!, s.lon!) }))
    .filter((x) => x.d <= STATION_RADIUS_KM)
    .sort((a, b) => a.d - b.d);
  // rozhoduje najbližšia stanica – vzdialenejšia môže byť v inej doline
  const nearest = near[0];
  if (!nearest) return null;
  const ev = check(nearest.s);
  return ev ? `Stále platí – stanica ${nearest.s.name}: ${ev}` : null;
}

/**
 * Predĺži hlásenia hmly a poľadovice, ktorým sa blíži koniec platnosti,
 * ak najbližšia stanica SHMÚ jav stále meria.
 */
export async function extendReportsFromStations(
  supabaseAdmin: AdminClient,
  readings?: StationReading[],
): Promise<{ checked: number; extended: number }> {
  const now = Date.now();
  const maxCap = Math.max(...Object.values(EXTENDABLE_JAV));
  const { data, error } = await supabaseAdmin
    .from("reports")
    .select("id, typ_javu, lat, lon, created_at, valid_until, confirm_count")
    .eq("country", "SK")
    .in("typ_javu", Object.keys(EXTENDABLE_JAV))
    .gte("created_at", new Date(now - maxCap).toISOString());
  if (error) throw error;
  const due = ((data ?? []) as ReportRow[]).filter((r) => {
    const exp = reportExpiresAt(r);
    return r.lat != null && r.lon != null && exp >= now && exp <= now + CHECK_AHEAD_MS;
  });
  if (!due.length) return { checked: 0, extended: 0 };

  let list = readings;
  if (!list) {
    const { fetchShmuReadings } = await import("./shmu-current.server");
    list = await fetchShmuReadings();
  }

  let extended = 0;
  for (const r of due) {
    const note = stationConfirms(r.typ_javu, r.lat!, r.lon!, list, now);
    if (!note) continue;
    const until = extendedUntil(r, now);
    if (!until) continue;
    const { error: upErr } = await supabaseAdmin
      .from("reports")
      .update({
        valid_until: new Date(until).toISOString(),
        confirm_note: note,
        confirmed_at: new Date(now).toISOString(),
        confirm_count: r.confirm_count + 1,
      })
      .eq("id", r.id);
    if (upErr) throw upErr;
    extended++;
  }
  return { checked: due.length, extended };
}
