import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeftIcon,
  BarChart3Icon,
  ChevronDownIcon,
  CpuIcon,
  FileTextIcon,
  Loader2Icon,
  TrendingDownIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getContentStats,
  getDataHealth,
  getJobRuns,
  getVisitStats,
  type StatsPeriod,
} from "@/lib/stats.functions";

export const Route = createFileRoute("/_authenticated/admin/statistiky")({
  component: StatsPage,
  head: () => ({
    meta: [
      { title: "Štatistiky čítanosti | Administrácia" },
      { name: "description", content: "Prehľad návštevnosti a čítanosti obsahu." },
    ],
  }),
});

const PERIODS: { value: StatsPeriod; label: string }[] = [
  { value: "7d", label: "7 dní" },
  { value: "30d", label: "30 dní" },
  { value: "365d", label: "Rok" },
  { value: "all", label: "Celé obdobie" },
];

const SECTION_LABEL: Record<string, string> = {
  page: "Mapy a stránky",
  article: "Aktuality",
  forecast: "Predpovede",
  encyclopedia: "SWSkopédia",
};

const SECTION_COLOR: Record<string, string> = {
  page: "var(--chart-1)",
  article: "var(--chart-2)",
  forecast: "var(--chart-3)",
  encyclopedia: "var(--chart-4)",
};

const TOOLTIP_STYLE = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
};
const AXIS_TICK = { fontSize: 11, fill: "var(--muted-foreground)" };

const nf = new Intl.NumberFormat("sk-SK");
const fmt = (n: number) => nf.format(n);

function StatsPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <Link
        to="/admin"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Späť do administrácie
      </Link>

      <header className="mt-4 flex items-start gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground">
          <BarChart3Icon className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Štatistiky</h1>
          <p className="mt-1 text-sm text-muted-foreground">Návštevnosť webu a čítanosť obsahu.</p>
        </div>
      </header>

      <VisitsPanel />
      <ContentPanel />
      <JobRunsPanel />
    </div>
  );
}

/* ───────────────────────── spoločné prvky ───────────────────────── */

function SectionTitle({
  icon,
  title,
  desc,
  right,
}: {
  icon: ReactNode;
  title: string;
  desc?: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          {icon}
        </span>
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {desc && <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

function Kpi({
  label,
  value,
  delta,
  hint,
}: {
  label: string;
  value: number;
  /** percentuálna zmena oproti porovnávaciemu obdobiu */
  delta?: number | null;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/50 p-4">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className="text-2xl font-bold sm:text-3xl">{fmt(value)}</span>
        {delta != null && Number.isFinite(delta) && (
          <span
            className={`inline-flex items-center gap-0.5 text-xs font-medium ${
              delta >= 0 ? "text-emerald-500" : "text-destructive"
            }`}
          >
            {delta >= 0 ? (
              <TrendingUpIcon className="h-3.5 w-3.5" />
            ) : (
              <TrendingDownIcon className="h-3.5 w-3.5" />
            )}
            {delta >= 0 ? "+" : ""}
            {Math.round(delta)} %
          </span>
        )}
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function pct(now: number, before: number): number | null {
  return before > 0 ? ((now - before) / before) * 100 : null;
}

function Toggle<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border border-border/60 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1 text-sm transition-colors ${
            value === o.value
              ? "bg-primary/15 text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Card({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-border/60 bg-card/40 p-4 ${className}`}>
      {title && <h3 className="mb-3 text-sm font-semibold">{title}</h3>}
      {children}
    </div>
  );
}

function Loading() {
  return (
    <div className="mt-6 flex justify-center">
      <Loader2Icon className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  );
}

function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
      {children}
    </p>
  );
}

/* ───────────────────────── návštevnosť ───────────────────────── */

const DOW = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];

function shortDay(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
  });
}

function longDay(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
}

function VisitsPanel() {
  const fetchVisits = useServerFn(getVisitStats);
  const [range, setRange] = useState<"30" | "90">("30");
  const { data, isLoading, error } = useQuery({
    queryKey: ["visit-stats"],
    queryFn: () => fetchVisits(),
    staleTime: 60_000,
  });

  const chart = useMemo(() => {
    const all = data?.days ?? [];
    // 7-dňový kĺzavý priemer počítaný z celej histórie, aby sedel aj na začiatku výrezu
    const withAvg = all.map((d, i) => {
      const win = all.slice(Math.max(0, i - 6), i + 1);
      return {
        ...d,
        label: shortDay(d.day),
        avg: Math.round(win.reduce((s, x) => s + x.visitors, 0) / win.length),
      };
    });
    return withAvg.slice(-Number(range));
  }, [data, range]);

  const best = chart.reduce<(typeof chart)[number] | null>(
    (b, d) => (!b || d.visitors > b.visitors ? d : b),
    null,
  );

  const byDow = useMemo(() => {
    const days = data?.days ?? [];
    return DOW.map((name, i) => {
      const list = days.filter((d) => (new Date(`${d.day}T12:00:00`).getDay() + 6) % 7 === i);
      return {
        name,
        avg: list.length ? Math.round(list.reduce((s, d) => s + d.visitors, 0) / list.length) : 0,
      };
    });
  }, [data]);
  const maxDow = Math.max(0, ...byDow.map((d) => d.avg));

  return (
    <section className="mt-8">
      <SectionTitle
        icon={<UsersIcon className="h-5 w-5" />}
        title="Návštevnosť"
        desc="Unikátni návštevníci za deň — jeden človek sa za deň počíta raz."
      />

      {isLoading && <Loading />}
      {error && <ErrorBox>Návštevnosť sa nepodarilo načítať.</ErrorBox>}

      {data && (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label="Dnes"
              value={data.today}
              delta={pct(data.today, data.yesterday)}
              hint="oproti včerajšku"
            />
            <Kpi label="Včera" value={data.yesterday} />
            <Kpi
              label="Posledných 7 dní"
              value={data.last7}
              delta={pct(data.last7, data.prev7)}
              hint="oproti predošlému týždňu"
            />
            <Kpi label="Priemer za deň" value={data.avg30} hint="za 30 dní" />
          </div>

          {data.days.length === 0 ? (
            <p className="mt-4 rounded-xl border border-border bg-card/40 p-4 text-sm text-muted-foreground">
              Meranie návštevnosti sa práve spustilo — prvé čísla uvidíš už dnes.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Návštevníci po dňoch</h3>
                  <Toggle
                    value={range}
                    onChange={setRange}
                    options={[
                      { value: "30", label: "30 dní" },
                      { value: "90", label: "90 dní" },
                    ]}
                  />
                </div>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chart} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="visitsFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.45} />
                          <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                        opacity={0.5}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={AXIS_TICK}
                        stroke="var(--border)"
                        minTickGap={24}
                      />
                      <YAxis tick={AXIS_TICK} stroke="var(--border)" allowDecimals={false} />
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        labelFormatter={(_, p) => (p?.[0] ? longDay(p[0].payload.day) : "")}
                        formatter={(v, name) => [
                          fmt(Number(v)),
                          name === "avg" ? "Priemer 7 dní" : "Návštevníci",
                        ]}
                      />
                      <Area
                        type="monotone"
                        dataKey="visitors"
                        stroke="var(--chart-1)"
                        strokeWidth={2}
                        fill="url(#visitsFill)"
                      />
                      <Line
                        type="monotone"
                        dataKey="avg"
                        stroke="var(--chart-4)"
                        strokeWidth={1.5}
                        strokeDasharray="4 3"
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Prerušovaná čiara = 7-dňový priemer.
                  {best ? ` Najsilnejší deň: ${longDay(best.day)} (${fmt(best.visitors)}).` : ""}
                </p>
              </Card>

              <Card title="Priemer podľa dňa v týždni">
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byDow} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                        opacity={0.5}
                        vertical={false}
                      />
                      <XAxis dataKey="name" tick={AXIS_TICK} stroke="var(--border)" />
                      <YAxis tick={AXIS_TICK} stroke="var(--border)" allowDecimals={false} />
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        cursor={{ fill: "var(--accent)", opacity: 0.3 }}
                        formatter={(v) => [fmt(Number(v)), "Priemer"]}
                      />
                      <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
                        {byDow.map((d) => (
                          <Cell
                            key={d.name}
                            fill="var(--chart-1)"
                            fillOpacity={d.avg === maxDow ? 1 : 0.45}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Za posledných 90 dní.</p>
              </Card>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* ───────────────────────── čítanosť obsahu ───────────────────────── */

const TOP_PAGES = 8;
const TOP_CONTENT = 10;

function ContentPanel() {
  const [period, setPeriod] = useState<StatsPeriod>("30d");
  const fetchStats = useServerFn(getContentStats);
  const { data, isLoading, error } = useQuery({
    queryKey: ["content-stats", period],
    queryFn: () => fetchStats({ data: { period } }),
    staleTime: 60_000,
  });

  const sections = useMemo(
    () =>
      Object.keys(SECTION_LABEL)
        .map((type) => ({
          type,
          name: SECTION_LABEL[type]!,
          views: data?.totals.find((t) => t.type === type)?.views ?? 0,
        }))
        .filter((s) => s.views > 0),
    [data],
  );

  const pages = useMemo(() => (data?.pages ?? []).filter((p) => p.views > 0), [data]);
  const topPages = pages.slice(0, TOP_PAGES);
  const restPages = pages.slice(TOP_PAGES);
  const restPagesViews = restPages.reduce((s, p) => s + p.views, 0);

  const content = useMemo(() => (data?.top ?? []).filter((t) => t.type !== "page"), [data]);
  const maxContent = Math.max(1, ...content.map((c) => c.views));

  return (
    <section className="mt-12">
      <SectionTitle
        icon={<FileTextIcon className="h-5 w-5" />}
        title="Čítanosť obsahu"
        desc="Koľkokrát boli otvorené mapy, články, predpovede a heslá."
        right={<Toggle value={period} onChange={setPeriod} options={PERIODS} />}
      />

      {isLoading && <Loading />}
      {error && <ErrorBox>Štatistiky sa nepodarilo načítať.</ErrorBox>}

      {data && (
        <>
          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            <Card title="Podiel sekcií">
              {data.total === 0 ? (
                <p className="text-sm text-muted-foreground">Za obdobie bez prečítaní.</p>
              ) : (
                <>
                  <div className="relative h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={sections}
                          dataKey="views"
                          nameKey="name"
                          innerRadius="62%"
                          outerRadius="95%"
                          paddingAngle={2}
                          stroke="none"
                        >
                          {sections.map((s) => (
                            <Cell key={s.type} fill={SECTION_COLOR[s.type]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmt(Number(v))} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-bold">{fmt(data.total)}</span>
                      <span className="text-[11px] text-muted-foreground">zobrazení</span>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {sections.map((s) => (
                      <li key={s.type} className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: SECTION_COLOR[s.type] }}
                        />
                        <span className="flex-1">{s.name}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {Math.round((s.views / data.total) * 100)} %
                        </span>
                        <span className="w-14 text-right font-medium tabular-nums">
                          {fmt(s.views)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 border-t border-border/50 pt-2 text-xs text-muted-foreground">
                    Od spustenia merania spolu {fmt(data.allTimeTotal)} zobrazení.
                  </p>
                </>
              )}
            </Card>

            <Card title="Najnavštevovanejšie mapy a stránky" className="lg:col-span-2">
              {topPages.length === 0 ? (
                <p className="text-sm text-muted-foreground">Za obdobie bez návštev.</p>
              ) : (
                <div style={{ height: Math.max(120, topPages.length * 34) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topPages}
                      layout="vertical"
                      margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
                    >
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="title"
                        width={130}
                        tick={AXIS_TICK}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        cursor={{ fill: "var(--accent)", opacity: 0.3 }}
                        formatter={(v) => [fmt(Number(v)), "Zobrazení"]}
                      />
                      <Bar
                        dataKey="views"
                        fill="var(--chart-1)"
                        radius={[0, 4, 4, 0]}
                        label={{ position: "right", fontSize: 11, fill: "var(--muted-foreground)" }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              {restPages.length > 0 && (
                <details className="group mt-3 border-t border-border/50 pt-2">
                  <summary className="flex cursor-pointer list-none items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                    <ChevronDownIcon className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                    Ďalších {restPages.length} stránok · spolu {fmt(restPagesViews)} zobrazení
                  </summary>
                  <ul className="mt-2 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
                    {restPages.map((p) => (
                      <li key={p.id} className="flex justify-between gap-2">
                        <span className="truncate">{p.title}</span>
                        <span className="tabular-nums text-muted-foreground">{fmt(p.views)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </Card>
          </div>

          <Card title="Najčítanejšie články, predpovede a heslá" className="mt-4">
            {content.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Za zvolené obdobie zatiaľ nie sú žiadne prečítania.
              </p>
            ) : (
              <ol className="space-y-2">
                {content.slice(0, TOP_CONTENT).map((item, i) => (
                  <li
                    key={`${item.type}:${item.id}`}
                    className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-x-3"
                  >
                    <span className="text-right text-xs text-muted-foreground">{i + 1}.</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="truncate font-medium">{item.title}</span>
                        <span
                          className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-background"
                          style={{ background: SECTION_COLOR[item.type] }}
                        >
                          {SECTION_LABEL[item.type] ?? item.type}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted/40">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(item.views / maxContent) * 100}%`,
                            background: SECTION_COLOR[item.type],
                          }}
                        />
                      </div>
                    </div>
                    <span className="text-sm font-medium tabular-nums">{fmt(item.views)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </>
      )}
    </section>
  );
}

/* ───────────────────────── automatika ───────────────────────── */

const JOB_LABEL: Record<string, string> = {
  "lightning-poll": "Blesky",
  "wind-poll": "Vietor",
  "precip-poll": "Zrážky",
  "nowcast-poll": "Blížiace sa zrážky (push)",
  "heat-poll": "Teplotné extrémy a mráz",
  "temp-extremes-poll": "Denné extrémy",
  "temp-extremes-backfill": "Dopĺňanie extrémov",
  "station-history-poll": "História staníc",
  "station-records-rebuild": "Rekordy staníc",
  "station-extremes-backfill": "Extrémy staníc",
  "station-climate-import": "Ročné štatistiky staníc",
  "aladin-dispatch": "ALADIN – spúšťanie výpočtu",
  "forecast-snapshot": "Vyhodnotenie – predpovede",
  "forecast-snapshot-openmeteo": "Vyhodnotenie – Open-Meteo (GitHub)",
  "forecast-evaluate": "Vyhodnotenie – skutočnosť",
  "push-queue": "Fronta upozornení (push)",
  "daily-max-facebook": "Facebook – denné maximá",
  "night-min-facebook": "Facebook – nočné minimá",
  "hourly-facebook": "Facebook – hodinový prehľad",
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60_000);
  if (min < 1) return "pred chvíľou";
  if (min < 60) return `pred ${min} min`;
  return `pred ${Math.round(min / 60)} h`;
}

/** Prehľad behov automatiky za posledných 24 hodín – predvolene zbalený. */
function JobRunsPanel() {
  const fetchJobs = useServerFn(getJobRuns);
  const { data, isLoading, error } = useQuery({
    queryKey: ["job-runs"],
    queryFn: () => fetchJobs(),
    staleTime: 60_000,
  });
  const fetchHealth = useServerFn(getDataHealth);
  const { data: health } = useQuery({
    queryKey: ["data-health"],
    queryFn: () => fetchHealth(),
    staleTime: 60_000,
  });
  const issues = health ?? [];
  const failing = (data ?? []).filter((j) => j.last && !j.last.ok).length;
  const stale = (data ?? []).filter((j) => j.stale).length;
  const bad = failing + stale + issues.length;

  return (
    <details className="group mt-12 rounded-xl border border-border/60 bg-card/30 p-4">
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <CpuIcon className="h-4 w-4" />
        </span>
        <div className="flex-1">
          <div className="font-semibold">Automatika za 24 hodín</div>
          <div className="text-xs text-muted-foreground">
            {data
              ? bad
                ? [
                    issues.length ? `neobnovuje sa: ${issues.length}` : "",
                    failing ? `${failing} z ${data.length} úloh naposledy zlyhalo` : "",
                    stale ? `${stale} ${stale === 1 ? "úloha nebeží" : "úlohy nebežia"}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : `Všetkých ${data.length} úloh v poriadku`
              : "Behy pravidelných úloh"}
          </div>
        </div>
        {data && (
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              bad ? "bg-destructive/15 text-destructive" : "bg-primary/15 text-primary"
            }`}
          >
            {bad ? "Chyba" : "OK"}
          </span>
        )}
        <ChevronDownIcon className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>

      {issues.length > 0 && (
        <ul className="mt-4 space-y-1 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {issues.map((i) => (
            <li key={i.text}>
              {i.text}{" "}
              <span className="text-muted-foreground">(zistené {relativeTime(i.since)})</span>
            </li>
          ))}
        </ul>
      )}
      {isLoading && <Loading />}
      {error && <ErrorBox>Prehľad automatiky sa nepodarilo načítať.</ErrorBox>}
      {data && data.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          Za posledných 24 hodín zatiaľ nemáme žiadne záznamy.
        </p>
      )}
      {data && data.length > 0 && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {data.map((j) => (
            <li
              key={j.job}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card/50 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{JOB_LABEL[j.job] ?? j.job}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {j.lastSeen ? `spustená ${relativeTime(j.lastSeen)}` : "bez záznamu"}
                  {j.runs24h
                    ? ` · výsledok ${j.runs24h}× · chyby: ${j.failures24h}`
                    : " · nemala čo hlásiť"}
                  {j.last?.error ? ` · ${j.last.error}` : ""}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                  j.stale || (j.last && !j.last.ok)
                    ? "bg-destructive/15 text-destructive"
                    : "bg-primary/15 text-primary"
                }`}
              >
                {j.stale ? "Nebeží" : j.last && !j.last.ok ? "Chyba" : "OK"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
