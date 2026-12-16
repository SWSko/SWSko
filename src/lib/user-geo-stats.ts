import { canonicalOkres } from "@/lib/place-okres";
import { DISTRICT_CENTERS } from "@/lib/district-centers";

/** Prehľad registrovaných používateľov podľa okresu z profilu (len súhrny, žiadne osobné údaje). */

export type UserGeoInput = {
  home_okres: string | null;
  favorite_places: unknown;
  created_at: string;
  /** Posledné prihlásenie (ISO) alebo null. */
  lastSignIn: string | null;
  /** Má na niektorom zariadení zapnuté push upozornenia. */
  hasPush: boolean;
  /** Počet ručných hlásení za posledných 30 dní. */
  reports30: number;
};

export type OkresUserStats = {
  okres: string;
  lat: number;
  lon: number;
  users: number;
  active30: number;
  push: number;
  reports30: number;
  /** Súčet skóre aktivity používateľov okresu. */
  score: number;
};

export type UserGeoStats = {
  total: number;
  located: number;
  new30: number;
  active7: number;
  active30: number;
  push: number;
  reports30: number;
  okresy: OkresUserStats[];
  /** Nové registrácie po dňoch (slovenský čas) od prvej registrácie po dnešok, vrátane dní s nulou. */
  daily: DailySignups[];
};

export type DailySignups = { day: string; count: number };

const DAY = 86_400_000;

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bratislava" });
/** Deň YYYY-MM-DD v slovenskom čase. */
export function skDay(t: number): string {
  return dayFmt.format(t);
}

/** Registrácie po dňoch, súvislý rad dní od prvej registrácie po `now`. */
export function dailySignups(createdAt: string[], now: number): DailySignups[] {
  const counts = new Map<string, number>();
  let first = Infinity;
  for (const iso of createdAt) {
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) continue;
    first = Math.min(first, t);
    const d = skDay(t);
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  if (!Number.isFinite(first)) return [];
  const out: DailySignups[] = [];
  const last = skDay(now);
  // Poludnie UTC – posun o deň nikdy nepreskočí ani nezopakuje deň pri zmene času.
  for (let t = Date.parse(`${skDay(first)}T12:00:00Z`); ; t += DAY) {
    const d = skDay(t);
    out.push({ day: d, count: counts.get(d) ?? 0 });
    if (d >= last) break;
  }
  return out;
}
/** Jeden človek s veľa hláseniami nesmie prekryť celý okres. */
export const REPORTS_CAP = 10;

/** Okres používateľa: domovský okres, inak prvé obľúbené miesto na Slovensku. */
export function userOkres(
  row: Pick<UserGeoInput, "home_okres" | "favorite_places">,
): string | null {
  const home = canonicalOkres("SK", row.home_okres);
  if (home) return home;
  const places = Array.isArray(row.favorite_places) ? row.favorite_places : [];
  for (const p of places) {
    if (!p || typeof p !== "object") continue;
    const place = p as { okres?: unknown; country?: unknown };
    if (place.country != null && place.country !== "SK") continue;
    const okres = canonicalOkres("SK", typeof place.okres === "string" ? place.okres : null);
    if (okres) return okres;
  }
  return null;
}

function daysSince(iso: string | null, now: number): number {
  if (!iso) return Infinity;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? (now - t) / DAY : Infinity;
}

/**
 * Skóre aktivity jedného používateľa:
 * prihlásenie do 7 dní 3 b., do 30 dní 2 b., do 90 dní 1 b.;
 * zapnuté upozornenia 2 b.; každé hlásenie za 30 dní 0,5 b. (najviac 5 b.).
 */
export function activityScore(
  u: Pick<UserGeoInput, "lastSignIn" | "hasPush" | "reports30">,
  now: number,
): number {
  const d = daysSince(u.lastSignIn, now);
  const signIn = d <= 7 ? 3 : d <= 30 ? 2 : d <= 90 ? 1 : 0;
  return signIn + (u.hasPush ? 2 : 0) + Math.min(Math.max(0, u.reports30), REPORTS_CAP) * 0.5;
}

/** Aktívny = prihlásil sa alebo poslal hlásenie za posledných `days` dní. */
export function isActive(
  u: Pick<UserGeoInput, "lastSignIn" | "reports30">,
  now: number,
  days = 30,
): boolean {
  return daysSince(u.lastSignIn, now) <= days || (days >= 30 && u.reports30 > 0);
}

export function aggregateUserGeo(users: UserGeoInput[], now: number): UserGeoStats {
  const map = new Map<string, OkresUserStats>(
    DISTRICT_CENTERS.map((d) => [
      d.name,
      {
        okres: d.name,
        lat: d.lat,
        lon: d.lon,
        users: 0,
        active30: 0,
        push: 0,
        reports30: 0,
        score: 0,
      },
    ]),
  );
  const out: UserGeoStats = {
    total: users.length,
    located: 0,
    new30: 0,
    active7: 0,
    active30: 0,
    push: 0,
    reports30: 0,
    okresy: [],
    daily: dailySignups(
      users.map((u) => u.created_at),
      now,
    ),
  };
  for (const u of users) {
    const active = isActive(u, now);
    if (daysSince(u.created_at, now) <= 30) out.new30 += 1;
    if (isActive(u, now, 7)) out.active7 += 1;
    if (active) out.active30 += 1;
    if (u.hasPush) out.push += 1;
    out.reports30 += u.reports30;

    const okres = userOkres(u);
    const row = okres ? map.get(okres) : undefined;
    if (!row) continue;
    out.located += 1;
    row.users += 1;
    if (active) row.active30 += 1;
    if (u.hasPush) row.push += 1;
    row.reports30 += u.reports30;
    row.score += activityScore(u, now);
  }
  out.okresy = [...map.values()].sort(
    (a, b) => b.users - a.users || b.score - a.score || a.okres.localeCompare(b.okres, "sk"),
  );
  return out;
}
