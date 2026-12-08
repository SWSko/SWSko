import type { CountryCode } from "@/lib/countries";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { PushRow } from "@/lib/notifications.server";
import { okresWithNeighbors, normalizeOkres } from "@/lib/okres-neighbors";

export type PushKind = "flash" | "forecast" | "article" | "storm" | "report" | "wind" | "nowcast" | "frost";

type Admin = SupabaseClient<Database>;

const PREF_COLUMN: Record<PushKind, string> = {
  flash: "notif_flash",
  forecast: "notif_forecast",
  article: "notif_article",
  storm: "notif_storm",
  report: "notif_report",
  wind: "notif_wind",
  nowcast: "notif_rain_nowcast",
  frost: "notif_frost",
};

const normalize = normalizeOkres;

/**
 * Okresy, z ktorých používateľ dostáva upozornenia viazané na miesto:
 * domovský okres a okresy všetkých obľúbených miest – na Slovensku každý
 * aj so všetkými priamo susediacimi okresmi.
 */
export function targetOkresy(home: string, places: string[], eventCountry: string): string[] {
  const expand = (o: string) => (eventCountry === "SK" ? okresWithNeighbors(o) : [normalize(o)]);
  return [...new Set([home, ...places].filter(Boolean).flatMap(expand))];
}

/** Aktuálna hodina v Bratislave (0–23). */
function localHour(): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Bratislava",
      hour: "2-digit",
      hour12: false,
    }).format(new Date()),
  );
}

/** Je zadaná hodina v tichom okne (okno môže prechádzať cez polnoc)? */
function inQuietWindow(hour: number, from: number, to: number): boolean {
  if (from === to) return false;
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

/**
 * Returns the push subscriptions that should receive a notification of the
 * given kind. Anonymous subscriptions get everything; signed-in users are
 * filtered by their profile switches. Location-bound alerts (storms and user
 * reports, wind) additionally match the user's home district and the districts
 * of all favourite places, each *with every directly neighbouring district*;
 * without any place the user receives alerts from everywhere.
 */
export async function selectSubscribers(
  supabaseAdmin: Admin,
  kind: PushKind,
  okres?: string | null,
  options?: {
    severe?: boolean;
    ignoreAllOkresy?: boolean;
    country?: CountryCode;
    /**
     * Zverejnené Upozornenie SWS pre okres (dážď, sneh, mrznúci dážď, poľadovica):
     * cieli ako búrky a vietor – okres so susedmi, aj neprihlásené odbery.
     */
    areaWarning?: boolean;
    /** Používateľ, ktorý udalosť sám vytvoril (napr. autor hlásenia) – push mu nepríde. */
    excludeUserId?: string | null;
  },
): Promise<PushRow[]> {
  const { data: subs } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth, user_id")
    .limit(5000);
  if (!subs?.length) return [];

  const userIds = [...new Set(subs.map((s) => s.user_id).filter(Boolean))] as string[];
  const prefs = new Map<
    string,
    {
      enabled: boolean;
      okresy: string[];
      allOkresy: boolean;
      quiet: boolean;
      countryAllowed: boolean;
      hasAnyLocation: boolean;
      /** Domovský okres a okresy obľúbených miest – bez susedov. */
      ownOkresy: string[];
    }
  >();
  const hour = localHour();
  const severe = options?.severe === true;

  const staffIds = new Set<string>();
  if (userIds.length) {
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", userIds);
    for (const r of roles ?? []) {
      if (r.role === "admin" || r.role === "moderator") staffIds.add(r.user_id);
    }
  }

  // Mráz je opt-in: stĺpec notif_frost (predvolene false) sa číta zvlášť,
  // aby jeho chýbanie v databáze nerozbilo ostatné upozornenia.
  const frostOptIn = new Set<string>();
  if (kind === "frost" && userIds.length) {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("id, notif_frost" as "id")
      .in("id", userIds);
    if (!error) {
      for (const r of (data ?? []) as unknown as { id: string; notif_frost?: boolean }[]) {
        if (r.notif_frost === true) frostOptIn.add(r.id);
      }
    }
  }

  if (userIds.length) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select(
        "id, favorite_places, home_okres, home_country, notif_countries, notif_flash, notif_forecast, notif_article, notif_storm, notif_report, notif_storm_all, notif_wind, notif_rain_nowcast, quiet_hours_enabled, quiet_from, quiet_to, quiet_allow_severe",
      )
      .in("id", userIds);
    // Okresy miest zjednotíme s názvami, ktoré používajú upozornenia
    // (staršie obľúbené miesta v zahraničí majú názov z vyhľadávania obcí).
    const { resolvePlaces, resolvePlaceOkres } = await import("./place-okres.server");
    for (const p of profiles ?? []) {
      const row = p as unknown as Record<string, unknown>;
      if (Array.isArray(row["favorite_places"])) {
        row["favorite_places"] = await resolvePlaces(row["favorite_places"] as { okres?: string; country?: string; name?: string }[]);
      }
      if (typeof row["home_okres"] === "string" && row["home_okres"]) {
        row["home_okres"] =
          (await resolvePlaceOkres(row["home_country"] as string | null, null, row["home_okres"] as string)) ??
          row["home_okres"];
      }
    }
    for (const p of profiles ?? []) {
      const row = p as unknown as Record<string, unknown>;
      const eventCountry = options?.country ?? "SK";
      const places = (
        Array.isArray(row["favorite_places"])
          ? (row["favorite_places"] as { okres?: string; country?: string }[])
          : []
      ).filter((pl) => (pl?.country ?? "SK") === eventCountry);
      const homeCountry =
        typeof row["home_country"] === "string" ? (row["home_country"] as string) : "SK";
      const home =
        homeCountry === eventCountry && typeof row["home_okres"] === "string"
          ? (row["home_okres"] as string)
          : "";
      const allPlaces = Array.isArray(row["favorite_places"])
        ? (row["favorite_places"] as { okres?: string; country?: string }[])
        : [];
      const rawCountries = Array.isArray(row["notif_countries"])
        ? (row["notif_countries"] as unknown[]).filter(
            (c): c is string => c === "SK" || c === "CZ" || c === "AT" || c === "PL" || c === "HU",
          )
        : [];
      // Krajiny upozornení volí len personál; bežný používateľ dostáva upozornenia
      // z domovskej krajiny a z krajín svojich obľúbených miest.
      const placeCountries = allPlaces.map((pl) => pl?.country ?? "SK");
      const allowedCountries =
        staffIds.has(p.id) && rawCountries.length ? rawCountries : [homeCountry, ...placeCountries];
      prefs.set(p.id, {
        countryAllowed: allowedCountries.includes(eventCountry),
        hasAnyLocation:
          allPlaces.length > 0 || (typeof row["home_okres"] === "string" && !!row["home_okres"]),
        enabled: kind === "frost" ? frostOptIn.has(p.id) : row[PREF_COLUMN[kind]] !== false,
        allOkresy: row["notif_storm_all"] === true,
        quiet:
          row["quiet_hours_enabled"] === true &&
          inQuietWindow(hour, Number(row["quiet_from"] ?? 22), Number(row["quiet_to"] ?? 7)) &&
          !(severe && row["quiet_allow_severe"] !== false),
        ownOkresy: [
          ...new Set([
            ...(home ? [normalize(home)] : []),
            ...places
              .map((pl) => (typeof pl?.okres === "string" ? normalize(pl.okres) : ""))
              .filter(Boolean),
          ]),
        ],
        // Domovský okres aj okresy obľúbených miest, na Slovensku so susedmi.
        okresy: targetOkresy(
          home,
          places.map((pl) => (typeof pl?.okres === "string" ? pl.okres : "")),
          eventCountry,
        ),
      });
    }
  }

  const target = okres ? normalize(okres) : "";

  return subs
    .filter((s) => {
      if (options?.excludeUserId && s.user_id === options.excludeUserId) return false;
      // Mráz a blížiace sa zrážky: len prihlásení so zapnutou voľbou a len pre
      // ich domovský okres a okresy obľúbených miest (bez susedov).
      if (kind === "frost" || (kind === "nowcast" && !options?.areaWarning)) {
        const pref = s.user_id ? prefs.get(s.user_id) : undefined;
        return (
          !!pref &&
          pref.enabled &&
          pref.countryAllowed &&
          !pref.quiet &&
          !!target &&
          pref.ownOkresy.includes(target)
        );
      }
      // Neprihlásené odbery dostávajú len slovenské upozornenia.
      if (!s.user_id) return (options?.country ?? "SK") === "SK";
      const pref = prefs.get(s.user_id);
      if (!pref) return true;
      if (!pref.enabled) return false;
      // Krajina sa uplatňuje len pri javoch viazaných na miesto; redakčný obsah
      // (flash, predpoveď, aktualita) chodí všetkým, ktorí ho majú zapnutý.
      const locationBound =
        kind === "storm" || kind === "report" || kind === "wind" || (kind === "nowcast" && options?.areaWarning === true);
      if (locationBound && !pref.countryAllowed) return false;
      // tiché hodiny: v nastavenom okne push nechodí (okrem najzávažnejších, ak je to povolené)
      if (pref.quiet) return false;
      if (locationBound && target) {
        if (pref.okresy.length === 0) {
          // Má nastavené miesta, ale v inej krajine → nič mu z tejto krajiny nechodí.
          if (pref.hasAnyLocation) return kind === "storm" && pref.allOkresy;
          return true;
        }
        // "Búrky z celého Slovenska" obchádza okresový filter, ale len pre búrky
        if (kind === "storm" && pref.allOkresy && options?.ignoreAllOkresy !== true) return true;
        return pref.okresy.includes(target);
      }
      return true;
    })
    .map((s) => ({ id: s.id, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }));
}

/**
 * Ochrana pred opakovaným push pri pretrvávajúcom jave: hlásenie sa po 45 min
 * zmaže a môže vzniknúť nanovo, ale ten istý push (napr. vietor v okrese)
 * odíde najviac raz za `minutes`. Vracia true, ak sa smie poslať.
 */
export async function claimPushSlot(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabaseAdmin: any,
  key: string,
  minutes = 180,
): Promise<boolean> {
  try {
    const { data, error } = await supabaseAdmin.rpc("claim_push_slot", {
      _key: key,
      _minutes: minutes,
    });
    if (error) return true;
    return data === true;
  } catch {
    return true;
  }
}
