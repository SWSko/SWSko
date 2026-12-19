import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Archív hlásení sa čistí po 30 dňoch – štatistika preto pokrýva rovnaké obdobie. */
export const REPORTER_STATS_DAYS = 30;

export type ReporterStats = {
  total: number;
  photos: number;
  confirmed: number;
  districts: number;
  activeDays: number;
  byType: { typ: string; count: number }[];
  last: string | null;
};

type Row = {
  typ_javu: string;
  okres: string | null;
  obrazok_url: string | null;
  created_at: string;
  confirm_count?: number | null;
};

/**
 * Štatistika hlásení prihláseného používateľa bez zmeny DB:
 * aktuálne hlásenia podľa author_id, archivované podľa mena autora
 * (len ak meno patrí jedinému účtu – rovnako ako v admin štatistike).
 */
export const getMyReporterStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ReporterStats> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - REPORTER_STATS_DAYS * 86_400_000).toISOString();

    const { data: me } = await supabaseAdmin
      .from("profiles")
      .select("username, display_name")
      .eq("id", context.userId)
      .maybeSingle();

    const live = await supabaseAdmin
      .from("reports")
      .select("id, typ_javu, okres, obrazok_url, created_at, confirm_count, author_name")
      .eq("author_id", context.userId)
      .eq("is_auto", false)
      .gte("created_at", since)
      .limit(2000);
    if (live.error) throw live.error;

    // mená, pod ktorými používateľ hlásil (profil + aktuálne hlásenia)
    const names = new Set<string>();
    for (const raw of [
      me?.username,
      me?.display_name,
      ...(live.data ?? []).map((r) => r.author_name),
    ]) {
      const n = raw?.trim();
      if (n) names.add(n);
    }

    const rows: Row[] = [...(live.data ?? [])];
    const seen = new Set((live.data ?? []).map((r) => r.id));
    for (const name of names) {
      // oddeľovače filtra PostgREST v mene – radšej nepárujeme
      if (/[,()"]/.test(name)) continue;
      // meno musí patriť práve jednému účtu, inak by sme pripísali cudzie hlásenia
      const owners = await supabaseAdmin
        .from("profiles")
        .select("id")
        .or(`username.ilike.${escapeLike(name)},display_name.ilike.${escapeLike(name)}`)
        .limit(2);
      if (owners.error || owners.data?.length !== 1 || owners.data[0].id !== context.userId)
        continue;
      const arch = await supabaseAdmin
        .from("reports_archive")
        .select("id, typ_javu, okres, obrazok_url, created_at")
        .ilike("author_name", escapeLike(name))
        .eq("is_auto", false)
        .gte("created_at", since)
        .limit(2000);
      if (arch.error) continue;
      for (const r of arch.data ?? []) {
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        rows.push(r);
      }
    }

    const byType = new Map<string, number>();
    const districts = new Set<string>();
    const days = new Set<string>();
    let photos = 0;
    let confirmed = 0;
    let last: string | null = null;
    for (const r of rows) {
      byType.set(r.typ_javu, (byType.get(r.typ_javu) ?? 0) + 1);
      if (r.okres) districts.add(r.okres);
      days.add(r.created_at.slice(0, 10));
      if (r.obrazok_url) photos++;
      if ((r.confirm_count ?? 0) > 0) confirmed++;
      if (!last || r.created_at > last) last = r.created_at;
    }

    return {
      total: rows.length,
      photos,
      confirmed,
      districts: districts.size,
      activeDays: days.size,
      byType: [...byType.entries()]
        .map(([typ, count]) => ({ typ, count }))
        .sort((a, b) => b.count - a.count),
      last,
    };
  });

/** Zneškodní zástupné znaky LIKE, aby meno sedelo presne. */
function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}
