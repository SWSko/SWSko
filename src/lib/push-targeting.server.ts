import type { CountryCode } from "@/lib/countries";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { PushRow } from "@/lib/notifications.server";
import { sharedLoad } from "@/lib/shared-load";
import { okresWithNeighbors, normalizeOkres } from "@/lib/okres-neighbors";

export type PushKind =
  | "flash"
  | "forecast"
  | "article"
  | "storm"
  | "report"
  | "wind"
  | "nowcast"
  | "frost"
  | "quake"
  | "morning";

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
  quake: "notif_quake",
  morning: "notif_morning",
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

type SubRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_id: string | null;
};
type TargetingData = {
  subs: SubRow[];
  profiles: Array<Record<string, unknown> & { id: string }>;
  staffIds: Set<string>;
  frostOptIn: Set<string>;
  quakeOptIn: Set<string>;
  morningOptIn: Set<string>;
};

/** Databáza vracia najviac 1000 riadkov naraz – čítame po stránkach. */
const PAGE = 1000;
/** Zoznam id v jednej požiadavke (dĺžka URL) */
const CHUNK = 150;
const DATA_TTL_MS = 30_000;
const dataCache = new WeakMap<object, { at: number; data: TargetingData }>();
const dataInflight = new WeakMap<object, Promise<TargetingData>>();

/**
 * Odbery, profily a role na jeden beh. Jeden beh (napr. búrky v 10 okresoch) volá
 * selectSubscribers viackrát – dáta sa načítajú raz (30 s), čo šetrí požiadavky.
 */
async function loadTargetingData(supabaseAdmin: Admin): Promise<TargetingData> {
  const hit = dataCache.get(supabaseAdmin);
  if (hit && Date.now() - hit.at < DATA_TTL_MS) return hit.data;
  return sharedLoad(dataInflight, supabaseAdmin as object, async () => {
    const at = Date.now();
    const data = await fetchTargetingData(supabaseAdmin);
    dataCache.set(supabaseAdmin, { at, data });
    return data;
  });
}

async function fetchTargetingData(supabaseAdmin: Admin): Promise<TargetingData> {
  const subs: SubRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, user_id")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`push_subscriptions: ${error.message}`);
    subs.push(...((data ?? []) as SubRow[]));
    if (!data || data.length < PAGE) break;
  }
  const userIds = [...new Set(subs.map((s) => s.user_id).filter(Boolean))] as string[];
  const chunks: string[][] = [];
  for (let i = 0; i < userIds.length; i += CHUNK) chunks.push(userIds.slice(i, i + CHUNK));

  const staffIds = new Set<string>();
  const frostOptIn = new Set<string>();
  const quakeOptIn = new Set<string>();
  const morningOptIn = new Set<string>();
  const profiles: TargetingData["profiles"] = [];
  for (const ids of chunks) {
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", ids);
    for (const r of roles ?? []) {
      if (r.role === "admin" || r.role === "moderator") staffIds.add(r.user_id);
    }
    // Mráz je opt-in: stĺpec notif_frost (predvolene false) sa číta zvlášť,
    // aby jeho chýbanie v databáze nerozbilo ostatné upozornenia.
    const { data: frost, error: frostError } = await supabaseAdmin
      .from("profiles")
      .select("id, notif_frost" as "id")
      .in("id", ids);
    if (!frostError) {
      for (const r of (frost ?? []) as unknown as { id: string; notif_frost?: boolean }[]) {
        if (r.notif_frost === true) frostOptIn.add(r.id);
      }
    }
    // zemetrasenia: opt-in rovnako ako mráz (stĺpec notif_quake, migrácia 0020)
    const { data: quake, error: quakeError } = await supabaseAdmin
      .from("profiles")
      .select("id, notif_quake" as "id")
      .in("id", ids);
    if (!quakeError) {
      for (const r of (quake ?? []) as unknown as { id: string; notif_quake?: boolean }[]) {
        if (r.notif_quake === true) quakeOptIn.add(r.id);
      }
    }
    // ranný súhrn: opt-in rovnako (stĺpec notif_morning, migrácia 0023)
    const { data: morning, error: morningError } = await supabaseAdmin
      .from("profiles")
      .select("id, notif_morning" as "id")
      .in("id", ids);
    if (!morningError) {
      for (const r of (morning ?? []) as unknown as { id: string; notif_morning?: boolean }[]) {
        if (r.notif_morning === true) morningOptIn.add(r.id);
      }
    }
    const { data: rows, error } = await supabaseAdmin
      .from("profiles")
      .select(
        "id, favorite_places, home_okres, home_country, notif_countries, notif_flash, notif_forecast, notif_article, notif_storm, notif_report, notif_storm_all, notif_wind, notif_rain_nowcast, quiet_hours_enabled, quiet_from, quiet_to, quiet_allow_severe",
      )
      .in("id", ids);
    if (error) console.error("push targeting: profiles", error.message);
    profiles.push(...((rows ?? []) as unknown as TargetingData["profiles"]));
  }

  // Okresy miest zjednotíme s názvami, ktoré používajú upozornenia
  // (staršie obľúbené miesta v zahraničí majú názov z vyhľadávania obcí).
  const { resolvePlaces, resolvePlaceOkres } = await import("./place-okres.server");
  for (const row of profiles) {
    if (Array.isArray(row["favorite_places"])) {
      row["favorite_places"] = await resolvePlaces(
        row["favorite_places"] as { okres?: string; country?: string; name?: string }[],
      );
    }
    if (typeof row["home_okres"] === "string" && row["home_okres"]) {
      row["home_okres"] =
        (await resolvePlaceOkres(
          row["home_country"] as string | null,
          null,
          row["home_okres"] as string,
        )) ?? row["home_okres"];
    }
  }
  return { subs, profiles, staffIds, frostOptIn, quakeOptIn, morningOptIn };
}

/** Slovenské domovské okresy, z ktorých si niekto zapol ranný súhrn (zjednotené názvy). */
export async function watchedMorningOkresy(supabaseAdmin: Admin): Promise<string[]> {
  const { profiles, morningOptIn } = await loadTargetingData(supabaseAdmin);
  const out = new Set<string>();
  for (const row of profiles) {
    const home = row["home_okres"];
    if (!morningOptIn.has(row.id) || (row["home_country"] ?? "SK") !== "SK") continue;
    if (typeof home === "string" && home) out.add(normalize(home));
  }
  return [...out].sort();
}

/**
 * Okresy (domov + obľúbené miesta), ktoré sledujú prihlásení používatelia
 * s push odberom a zapnutými „Blížiacimi sa zrážkami“ – pre ktoré okresy sa oplatí
 * počítať predpoveď. Názvy okresov sú zjednotené s okresmi upozornení.
 */
export async function watchedNowcastOkresy(
  supabaseAdmin: Admin,
): Promise<Array<{ okres: string; country: CountryCode }>> {
  const { profiles } = await loadTargetingData(supabaseAdmin);
  const out = new Map<string, { okres: string; country: CountryCode }>();
  const add = (okres: unknown, country: unknown) => {
    const c = (
      typeof country === "string" && ["SK", "CZ", "AT", "PL", "HU"].includes(country)
        ? country
        : "SK"
    ) as CountryCode;
    if (typeof okres === "string" && okres) out.set(`${c}:${okres}`, { okres, country: c });
  };
  for (const row of profiles) {
    if (row["notif_rain_nowcast"] === false) continue;
    add(row["home_okres"], row["home_country"]);
    for (const pl of Array.isArray(row["favorite_places"])
      ? (row["favorite_places"] as { okres?: string; country?: string }[])
      : [])
      add(pl?.okres, pl?.country);
  }
  return [...out.values()];
}

/**
 * Odbery, ktoré majú dostať upozornenie daného druhu. Len prihlásení používatelia,
 * podľa prepínačov v profile a tichých hodín. Javy viazané na miesto (búrky,
 * hlásenia, vietor, Upozornenia SWS) cielia na domovský okres a okresy obľúbených
 * miest – na Slovensku aj so susednými okresmi; bez nastaveného miesta chodia odvšadiaľ
 * (z domovskej krajiny). Mráz a blížiace sa zrážky len pre vlastné okresy bez susedov.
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
    /** Redakčný obsah (flash) len pre jednu krajinu – filtruje podľa krajín používateľa. */
    countryOnly?: boolean;
    /** Používateľ, ktorý udalosť sám vytvoril (napr. autor hlásenia) – push mu nepríde. */
    excludeUserId?: string | null;
    /** Zemetrasenie: silný otras ide používateľom zo všetkých krajín (nielen krajiny epicentra). */
    anyCountry?: boolean;
  },
): Promise<PushRow[]> {
  const { subs, profiles, staffIds, frostOptIn, quakeOptIn, morningOptIn } =
    await loadTargetingData(supabaseAdmin);
  if (!subs.length) return [];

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
      /** Len domovský okres (ranný súhrn). */
      homeOkres: string;
    }
  >();
  const hour = localHour();
  const severe = options?.severe === true;

  {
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
        enabled:
          kind === "frost"
            ? frostOptIn.has(p.id)
            : kind === "quake"
              ? quakeOptIn.has(p.id)
              : kind === "morning"
                ? morningOptIn.has(p.id)
                : row[PREF_COLUMN[kind]] !== false,
        allOkresy: row["notif_storm_all"] === true,
        quiet:
          row["quiet_hours_enabled"] === true &&
          inQuietWindow(hour, Number(row["quiet_from"] ?? 22), Number(row["quiet_to"] ?? 7)) &&
          !(severe && row["quiet_allow_severe"] !== false),
        homeOkres: home ? normalize(home) : "",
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
      // Ranný súhrn: len zapnutá voľba a len domovský okres.
      if (kind === "morning") {
        const pref = s.user_id ? prefs.get(s.user_id) : undefined;
        return !!pref && pref.enabled && !pref.quiet && !!target && pref.homeOkres === target;
      }
      // Zemetrasenia: len prihlásení so zapnutou voľbou, podľa krajiny (nie okresu).
      if (kind === "quake") {
        const pref = s.user_id ? prefs.get(s.user_id) : undefined;
        return (
          !!pref &&
          pref.enabled &&
          (options?.anyCountry === true || pref.countryAllowed) &&
          !pref.quiet
        );
      }
      // Upozornenia dostávajú len registrovaní (prihlásení) používatelia.
      if (!s.user_id) return false;
      const pref = prefs.get(s.user_id);
      // bez načítaného profilu nevieme voľby – radšej nič neposielame
      if (!pref) return false;
      if (!pref.enabled) return false;
      // Krajina sa uplatňuje len pri javoch viazaných na miesto; redakčný obsah
      // (flash, predpoveď, aktualita) chodí všetkým, ktorí ho majú zapnutý.
      const locationBound =
        kind === "storm" ||
        kind === "report" ||
        kind === "wind" ||
        (kind === "nowcast" && options?.areaWarning === true);
      if ((locationBound || options?.countryOnly === true) && !pref.countryAllowed) return false;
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
