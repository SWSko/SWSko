import { aggregateUserGeo, type UserGeoInput, type UserGeoStats } from "@/lib/user-geo-stats";

const PAGE = 1000;

/** Načíta všetky riadky po stránkach (Data API vracia najviac 1000 naraz). */
async function allRows<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 50_000; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) break;
  }
  return out;
}

/** Súhrn registrovaných používateľov podľa okresov. Volať len po overení role. */
export async function loadUserGeoStats(): Promise<UserGeoStats> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = Date.now();
  const since = new Date(now - 30 * 86_400_000).toISOString();

  const [profiles, pushRows, liveReports, archived] = await Promise.all([
    allRows((from, to) =>
      supabaseAdmin
        .from("profiles")
        .select("id, username, display_name, home_okres, favorite_places, created_at")
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      supabaseAdmin
        .from("push_subscriptions")
        .select("user_id")
        .not("user_id", "is", null)
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      supabaseAdmin
        .from("reports")
        .select("author_id")
        .eq("is_auto", false)
        .not("author_id", "is", null)
        .gte("created_at", since)
        .order("id")
        .range(from, to),
    ),
    allRows((from, to) =>
      supabaseAdmin
        .from("reports_archive")
        .select("author_name")
        .eq("is_auto", false)
        .not("author_name", "is", null)
        .gte("created_at", since)
        .order("id")
        .range(from, to),
    ),
  ]);

  // Posledné prihlásenie z účtov.
  const lastSignIn = new Map<string, string | null>();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: PAGE });
    if (error) throw new Error(error.message);
    for (const u of data.users) lastSignIn.set(u.id, u.last_sign_in_at ?? null);
    if (data.users.length < PAGE) break;
  }

  const pushUsers = new Set(pushRows.map((r) => r.user_id));

  const reports = new Map<string, number>();
  const bump = (id: string) => reports.set(id, (reports.get(id) ?? 0) + 1);
  for (const r of liveReports) if (r.author_id) bump(r.author_id);

  // Zmazané hlásenia si pamätajú len meno autora – priradíme ho, ak patrí práve jednému účtu.
  const byName = new Map<string, string | null>();
  for (const p of profiles) {
    for (const raw of new Set([p.username, p.display_name])) {
      const name = raw?.trim().toLowerCase();
      if (!name) continue;
      byName.set(name, byName.has(name) && byName.get(name) !== p.id ? null : p.id);
    }
  }
  for (const r of archived) {
    const id = byName.get(r.author_name?.trim().toLowerCase() ?? "");
    if (id) bump(id);
  }

  const users: UserGeoInput[] = profiles.map((p) => ({
    home_okres: p.home_okres,
    favorite_places: p.favorite_places,
    created_at: p.created_at,
    lastSignIn: lastSignIn.get(p.id) ?? null,
    hasPush: pushUsers.has(p.id),
    reports30: reports.get(p.id) ?? 0,
  }));
  return aggregateUserGeo(users, now);
}
