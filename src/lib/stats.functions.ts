import { isJobStale } from "@/lib/job-stale";
import type { HealthState } from "@/lib/data-health";
import { allRows } from "@/lib/all-rows";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PAGE_TITLES } from "@/lib/page-titles";
import type { UserGeoStats } from "@/lib/user-geo-stats";
import type { PushStats, ReportStats, StationHealthStats } from "@/lib/admin-stats";
import type { ForecastEval } from "@/lib/forecast-eval";

export type StatsPeriod = "7d" | "30d" | "365d" | "all";

export type StatsItem = {
  type: string;
  id: string;
  title: string;
  views: number;
};

export type ContentStats = {
  period: StatsPeriod;
  totals: { type: string; views: number }[];
  total: number;
  top: StatsItem[];
  pages: { id: string; title: string; views: number; allTime: number }[];
  allTimeTotal: number;
};

const SINCE_DAYS: Record<StatsPeriod, number | null> = {
  "7d": 7,
  "30d": 30,
  "365d": 365,
  all: null,
};

export const getContentStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { period?: StatsPeriod }) => ({
    period: (input?.period ?? "30d") as StatsPeriod,
  }))
  .handler(async ({ data, context }): Promise<ContentStats> => {
    const days = SINCE_DAYS[data.period] ?? null;
    const since = days === null ? null : new Date(Date.now() - days * 86_400_000).toISOString();

    const { data: rows, error } = await context.supabase.rpc("content_view_stats", {
      _since: since as unknown as string,
    });
    if (error) throw error;

    const list = (rows ?? []).map((r) => ({
      type: r.content_type as string,
      id: r.content_id as string,
      views: Number(r.views ?? 0),
    }));

    const totalsMap = new Map<string, number>();
    for (const r of list) totalsMap.set(r.type, (totalsMap.get(r.type) ?? 0) + r.views);

    const topRaw = [...list].sort((a, b) => b.views - a.views).slice(0, 20);

    const ids = (type: string) => topRaw.filter((r) => r.type === type).map((r) => r.id);
    const titles = new Map<string, string>();

    const articleIds = ids("article");
    const encIds = ids("encyclopedia");
    const forecastIds = ids("forecast");

    const [articles, entries, forecasts] = await Promise.all([
      articleIds.length
        ? context.supabase.from("articles").select("id, title").in("id", articleIds)
        : Promise.resolve({ data: [] as { id: string; title: string }[] }),
      encIds.length
        ? context.supabase.from("encyclopedia_entries").select("id, title").in("id", encIds)
        : Promise.resolve({ data: [] as { id: string; title: string }[] }),
      forecastIds.length
        ? context.supabase.from("forecasts").select("id, title").in("id", forecastIds)
        : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    ]);

    for (const [type, res] of [
      ["article", articles],
      ["encyclopedia", entries],
      ["forecast", forecasts],
    ] as const) {
      for (const row of (res.data ?? []) as { id: string; title: string }[]) {
        titles.set(`${type}:${row.id}`, row.title);
      }
    }

    const top: StatsItem[] = topRaw.map((r) => ({
      ...r,
      title:
        r.type === "page"
          ? (PAGE_TITLES[r.id] ?? r.id)
          : (titles.get(`${r.type}:${r.id}`) ?? "Odstránený obsah"),
    }));

    const { data: allRows } = await context.supabase
      .from("content_views")
      .select("content_type, content_id, views");
    const allTimeTotal = (allRows ?? []).reduce((sum, r) => sum + Number(r.views ?? 0), 0);

    const periodPage = new Map<string, number>();
    for (const r of list) if (r.type === "page") periodPage.set(r.id, r.views);
    const allTimePage = new Map<string, number>();
    for (const r of allRows ?? []) {
      if (r.content_type === "page") allTimePage.set(r.content_id, Number(r.views ?? 0));
    }
    const pageIds = [
      ...new Set([...Object.keys(PAGE_TITLES), ...periodPage.keys(), ...allTimePage.keys()]),
    ];
    const pages = pageIds
      .map((id) => ({
        id,
        title: PAGE_TITLES[id] ?? id,
        views: periodPage.get(id) ?? 0,
        allTime: allTimePage.get(id) ?? 0,
      }))
      .sort((a, b) => b.views - a.views || b.allTime - a.allTime);

    return {
      period: data.period,
      totals: [...totalsMap.entries()].map(([type, views]) => ({ type, views })),
      total: list.reduce((s, r) => s + r.views, 0),
      top,
      pages,
      allTimeTotal,
    };
  });

export type VisitDay = { day: string; visitors: number };

export type VisitStats = {
  days: VisitDay[];
  today: number;
  yesterday: number;
  last7: number;
  /** Návštevy za 7 dní pred posledným týždňom (na porovnanie trendu). */
  prev7: number;
  last30: number;
  avg30: number;
};

/** Unikátne denné návštevy webu (len pre adminov/moderátorov). */
export const getVisitStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<VisitStats> => {
    const { data, error } = await context.supabase.rpc("daily_visit_stats", { _days: 90 });
    if (error) throw error;

    const days: VisitDay[] = (data ?? []).map((r) => ({
      day: String(r.day),
      visitors: Number(r.visitors ?? 0),
    }));

    const byDay = new Map(days.map((d) => [d.day, d.visitors]));
    const key = (offset: number) =>
      new Date(Date.now() - offset * 86_400_000).toLocaleDateString("sv-SE", {
        timeZone: "Europe/Bratislava",
      });

    const sumLast = (n: number, skip = 0) => {
      let s = 0;
      for (let i = skip; i < skip + n; i++) s += byDay.get(key(i)) ?? 0;
      return s;
    };

    const last30 = sumLast(30);
    return {
      days,
      today: byDay.get(key(0)) ?? 0,
      yesterday: byDay.get(key(1)) ?? 0,
      last7: sumLast(7),
      prev7: sumLast(7, 7),
      last30,
      avg30: Math.round(last30 / 30),
    };
  });

export type JobRun = {
  job: string;
  ok: boolean;
  error: string | null;
  duration_ms: number | null;
  created_at: string;
  detail: Record<string, number | string | boolean | null> | null;
};

export type JobSummary = {
  job: string;
  /** posledný zapísaný beh za 24 h (tiché behy bez výsledku sa nezapisujú) */
  last: JobRun | null;
  failures24h: number;
  runs24h: number;
  /** posledné spustenie vrátane tichých behov */
  lastSeen: string | null;
  /** úloha sa nespustila dlhšie, ako je pre ňu bežné */
  stale: boolean;
};

/** Prehľad posledných behov automatiky (len pre adminov cez RLS). */
export const getJobRuns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<JobSummary[]> => {
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const data = await allRows((from, to) =>
      context.supabase
        .from("job_runs")
        .select("job, ok, error, duration_ms, created_at, detail")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    );

    const { data: beats } = await context.supabase
      .from("site_settings")
      .select("key, value")
      .like("key", "job-heartbeat:%");
    const seen = new Map<string, string>();
    for (const b of beats ?? []) {
      const at = (b.value as { at?: string } | null)?.at;
      if (at) seen.set(b.key.slice("job-heartbeat:".length), at);
    }

    const map = new Map<string, JobSummary>();
    const blank = (job: string): JobSummary => ({
      job,
      last: null,
      failures24h: 0,
      runs24h: 0,
      lastSeen: null,
      stale: false,
    });
    for (const row of data as JobRun[]) {
      // práve bežiaca úloha má dočasne ok = false, chyba to je až po uplynutí času
      const running = (row.detail as { status?: string } | null)?.status === "running";
      if (running && Date.now() - Date.parse(row.created_at) < 8 * 60_000) continue;
      const entry = map.get(row.job) ?? blank(row.job);
      map.set(row.job, entry);
      if (!entry.last) entry.last = row;
      entry.runs24h += 1;
      if (!row.ok) entry.failures24h += 1;
    }
    for (const job of seen.keys()) if (!map.has(job) && job !== "test") map.set(job, blank(job));
    for (const entry of map.values()) {
      const runAt = entry.last?.created_at ?? null;
      const beat = seen.get(entry.job) ?? null;
      entry.lastSeen = beat && (!runAt || beat > runAt) ? beat : runAt;
      entry.stale = isJobStale(entry.job, entry.lastSeen);
    }
    return [...map.values()].sort((a, b) => a.job.localeCompare(b.job));
  });

/** Čo sa na webe práve neobnovuje (zapisuje strážca dát každých 10 minút). */
export const getDataHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Array<{ text: string; since: string }>> => {
    await requireStaff(context);
    const { data, error } = await context.supabase
      .from("site_settings")
      .select("value")
      .eq("key", "data-health")
      .maybeSingle();
    if (error) throw error;
    const open = (data?.value as HealthState | undefined)?.open ?? {};
    return Object.values(open).map(({ text, since }) => ({ text, since }));
  });

/** Registrovaní používatelia podľa okresov (len admini a moderátori; iba súhrny). */
export const getUserGeoStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<UserGeoStats> => {
    const [admin, moderator] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "moderator" }),
    ]);
    if (!admin.data && !moderator.data) throw new Error("Forbidden");
    const { loadUserGeoStats } = await import("@/lib/user-geo-stats.server");
    return loadUserGeoStats();
  });

type RoleClient = {
  rpc: (
    fn: "has_role",
    args: { _user_id: string; _role: "admin" | "moderator" },
  ) => PromiseLike<{ data: boolean | null }>;
};

/** Súhrny smú vidieť len admini a moderátori. */
async function requireStaff(context: { supabase: RoleClient; userId: string }) {
  const [admin, moderator] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "moderator" }),
  ]);
  if (!admin.data && !moderator.data) throw new Error("Forbidden");
}

/** Hlásenia po dňoch, typoch, krajinách a okresoch (archív siaha 30 dní dozadu). */
export const getReportStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { days?: number }) => ({ days: input?.days === 7 ? 7 : 30 }))
  .handler(async ({ data, context }): Promise<ReportStats> => {
    await requireStaff(context);
    const { loadReportStats } = await import("@/lib/admin-stats.server");
    return loadReportStats(data.days);
  });

/** Odbery push upozornení, nastavenia a cielené odoslania. */
export const getPushStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PushStats> => {
    await requireStaff(context);
    const { loadPushStats } = await import("@/lib/admin-stats.server");
    return loadPushStats();
  });

/** Čerstvosť a úplnosť meraní staníc vo všetkých krajinách. */
export const getStationHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StationHealthStats> => {
    await requireStaff(context);
    const { loadStationHealth } = await import("@/lib/admin-stats.server");
    return loadStationHealth();
  });

/** Vyhodnotenie predpovedí modelov voči meraniam staníc SHMÚ. */
export const getForecastEval = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { days?: number }) => ({
    days: input?.days === 7 ? 7 : input?.days === 90 ? 90 : 30,
  }))
  .handler(async ({ data, context }): Promise<ForecastEval> => {
    await requireStaff(context);
    const { loadForecastEval } = await import("@/lib/forecast-eval.server");
    return loadForecastEval(data.days);
  });
