import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftIcon, BarChart3Icon, EyeIcon, Loader2Icon, UsersIcon } from "lucide-react";
import {
  getContentStats,
  getJobRuns,
  getVisitStats,
  type StatsPeriod,
} from "@/lib/stats.functions";

export const Route = createFileRoute("/_authenticated/admin/statistiky")({
  component: StatsPage,
  head: () => ({
    meta: [
      { title: "Štatistiky čítanosti | Administrácia" },
      { name: "description", content: "Prehľad čítanosti článkov, hesiel a predpovedí." },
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
  article: "Aktuality",
  encyclopedia: "SWSkopédia",
  forecast: "Predpovede",
  page: "Mapy a stránky",
};

function StatsPage() {
  const [period, setPeriod] = useState<StatsPeriod>("30d");
  const fetchStats = useServerFn(getContentStats);
  const { data, isLoading, error } = useQuery({
    queryKey: ["content-stats", period],
    queryFn: () => fetchStats({ data: { period } }),
    staleTime: 60_000,
  });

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
          <h1 className="text-2xl font-bold tracking-tight">Štatistiky čítanosti</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Koľkokrát bol obsah prečítaný — podľa sekcie a obdobia.
          </p>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setPeriod(p.value)}
            className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
              period === p.value
                ? "border-primary bg-primary/15 text-foreground"
                : "border-border/60 text-muted-foreground hover:bg-accent/30"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="mt-10 flex justify-center">
          <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {error && (
        <p className="mt-8 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Štatistiky sa nepodarilo načítať.
        </p>
      )}

      {data && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-card/50 p-5">
              <div className="text-xs uppercase tracking-widest text-muted-foreground">
                Spolu za obdobie
              </div>
              <div className="mt-2 text-3xl font-bold">{data.total}</div>
            </div>
            {Object.keys(SECTION_LABEL).map((type) => (
              <div key={type} className="rounded-xl border border-border/60 bg-card/50 p-5">
                <div className="text-xs uppercase tracking-widest text-muted-foreground">
                  {SECTION_LABEL[type]}
                </div>
                <div className="mt-2 text-3xl font-bold">
                  {data.totals.find((t) => t.type === type)?.views ?? 0}
                </div>
              </div>
            ))}
            <div className="rounded-xl border border-border/60 bg-card/50 p-5">
              <div className="text-xs uppercase tracking-widest text-muted-foreground">
                Od spustenia merania
              </div>
              <div className="mt-2 text-3xl font-bold">{data.allTimeTotal}</div>
            </div>
          </div>

          <h2 className="mt-10 text-lg font-semibold">Mapy a stránky — jednotlivo</h2>
          <div className="mt-3 overflow-hidden rounded-xl border border-border/60">
            <table className="w-full text-sm">
              <thead className="bg-card/60 text-left text-xs uppercase tracking-widest text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Stránka</th>
                  <th className="px-4 py-3 text-right">Za obdobie</th>
                  <th className="px-4 py-3 text-right">Celkovo</th>
                </tr>
              </thead>
              <tbody>
                {data.pages.map((p) => (
                  <tr key={p.id} className="border-t border-border/50">
                    <td className="px-4 py-3 font-medium">{p.title}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center gap-1.5">
                        <EyeIcon className="h-3.5 w-3.5 text-muted-foreground" />
                        {p.views}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{p.allTime}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mt-10 text-lg font-semibold">Najčítanejší obsah</h2>
          {data.top.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Za zvolené obdobie zatiaľ nie sú žiadne prečítania.
            </p>
          ) : (
            <div className="mt-3 overflow-hidden rounded-xl border border-border/60">
              <table className="w-full text-sm">
                <thead className="bg-card/60 text-left text-xs uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Názov</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Sekcia</th>
                    <th className="px-4 py-3 text-right">Prečítaní</th>
                  </tr>
                </thead>
                <tbody>
                  {data.top.map((item, i) => (
                    <tr key={`${item.type}:${item.id}`} className="border-t border-border/50">
                      <td className="px-4 py-3 text-muted-foreground">{i + 1}</td>
                      <td className="px-4 py-3 font-medium">{item.title}</td>
                      <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">
                        {SECTION_LABEL[item.type] ?? item.type}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1.5">
                          <EyeIcon className="h-3.5 w-3.5 text-muted-foreground" />
                          {item.views}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <VisitsPanel />

      <JobRunsPanel />
    </div>
  );
}

const JOB_LABEL: Record<string, string> = {
  "lightning-poll": "Blesky",
  "wind-poll": "Vietor",
  "precip-poll": "Zrážky",
  "heat-poll": "Teplotné extrémy (horúčava/mráz)",
  "temp-extremes-poll": "Denné extrémy",
  "temp-extremes-backfill": "Dopĺňanie extrémov",
  "station-history-poll": "História staníc",
  "station-records-rebuild": "Rekordy staníc",
  "station-extremes-backfill": "Extrémy staníc",
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60_000);
  if (min < 1) return "pred chvíľou";
  if (min < 60) return `pred ${min} min`;
  const hod = Math.round(min / 60);
  return `pred ${hod} h`;
}

/** Prehľad behov automatiky za posledných 24 hodín. */
function JobRunsPanel() {
  const fetchJobs = useServerFn(getJobRuns);
  const { data, isLoading, error } = useQuery({
    queryKey: ["job-runs"],
    queryFn: () => fetchJobs(),
    staleTime: 60_000,
  });

  return (
    <section className="mt-12">
      <h2 className="text-lg font-semibold">Automatika za 24 hodín</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Kedy naposledy zbehli pravidelné úlohy a či nezlyhali.
      </p>

      {isLoading && (
        <div className="mt-6 flex justify-center">
          <Loader2Icon className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Prehľad automatiky sa nepodarilo načítať.
        </p>
      )}
      {data && data.length === 0 && (
        <p className="mt-4 rounded-xl border border-border bg-card/40 p-4 text-sm text-muted-foreground">
          Za posledných 24 hodín zatiaľ nemáme žiadne záznamy.
        </p>
      )}
      {data && data.length > 0 && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {data.map((j) => (
            <li
              key={j.job}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card/50 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{JOB_LABEL[j.job] ?? j.job}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {relativeTime(j.last.created_at)} · {j.runs24h}× · chyby: {j.failures24h}
                  {j.last.error ? ` · ${j.last.error}` : ""}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                  j.last.ok ? "bg-primary/15 text-primary" : "bg-destructive/15 text-destructive"
                }`}
              >
                {j.last.ok ? "OK" : "Chyba"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function formatDay(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("sk-SK", { day: "numeric", month: "numeric" });
}

/** Unikátne denné návštevy webu. */
function VisitsPanel() {
  const fetchVisits = useServerFn(getVisitStats);
  const { data, isLoading, error } = useQuery({
    queryKey: ["visit-stats"],
    queryFn: () => fetchVisits(),
    staleTime: 60_000,
  });

  const max = Math.max(1, ...(data?.days.map((d) => d.visitors) ?? [1]));

  return (
    <section className="mt-12">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <UsersIcon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-lg font-semibold">Unikátne denné návštevy</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Koľko rôznych ľudí denne otvorí web. Jeden návštevník sa za deň počíta raz.
          </p>
        </div>
      </div>

      {isLoading && (
        <div className="mt-6 flex justify-center">
          <Loader2Icon className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Návštevnosť sa nepodarilo načítať.
        </p>
      )}

      {data && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Dnes", value: data.today },
              { label: "Včera", value: data.yesterday },
              { label: "Posledných 7 dní", value: data.last7 },
              { label: "Priemer za deň (30 dní)", value: data.avg30 },
            ].map((c) => (
              <div key={c.label} className="rounded-xl border border-border/60 bg-card/50 p-5">
                <div className="text-xs uppercase tracking-widest text-muted-foreground">
                  {c.label}
                </div>
                <div className="mt-2 text-3xl font-bold">{c.value}</div>
              </div>
            ))}
          </div>

          {data.days.length === 0 ? (
            <p className="mt-4 rounded-xl border border-border bg-card/40 p-4 text-sm text-muted-foreground">
              Meranie návštevnosti sa práve spustilo — prvé čísla uvidíš už dnes.
            </p>
          ) : (
            <div className="mt-6 overflow-x-auto rounded-xl border border-border/60 bg-card/40 p-4">
              <div className="flex h-40 min-w-full items-end gap-1">
                {data.days.map((d) => (
                  <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      className="w-full min-w-[6px] rounded-t bg-primary/70"
                      style={{ height: `${Math.max(2, (d.visitors / max) * 100)}%` }}
                      title={`${formatDay(d.day)}: ${d.visitors}`}
                    />
                    <span className="hidden text-[10px] text-muted-foreground sm:block">
                      {formatDay(d.day)}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Posledných {data.days.length} dní · najviac za deň: {max}
              </p>
            </div>
          )}
          {data.days.length ? <VisitCalendar days={data.days} max={max} /> : null}
        </>
      )}
    </section>
  );
}

/** Heat mapa návštevnosti: týždne × dni v týždni, sýtejšia farba = viac návštev. */
function VisitCalendar({ days, max }: { days: { day: string; visitors: number }[]; max: number }) {
  const DOW = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];
  // Pondelok = 0; prvý týždeň doplnený prázdnymi bunkami.
  const dow = (d: string) => (new Date(`${d}T12:00:00`).getDay() + 6) % 7;
  const cells: ({ day: string; visitors: number } | null)[] = [
    ...Array.from({ length: dow(days[0]!.day) }, () => null),
    ...days,
  ];
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  const byDow = DOW.map((_, i) => {
    const list = days.filter((d) => dow(d.day) === i);
    return list.length ? Math.round(list.reduce((s, d) => s + d.visitors, 0) / list.length) : 0;
  });
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-border/60 bg-card/40 p-4">
      <h3 className="text-sm font-semibold">Návštevnosť podľa dní v týždni</h3>
      <div className="mt-3 inline-grid gap-1" style={{ gridTemplateColumns: `28px repeat(${weeks.length}, 22px) 56px` }}>
        {DOW.map((name, i) => (
          <Fragment key={name}>
            <span className="text-[11px] leading-[22px] text-muted-foreground">{name}</span>
            {weeks.map((w, wi) => {
              const c = w[i];
              return (
                <span
                  key={wi}
                  title={c ? `${c.day}: ${c.visitors}` : undefined}
                  className="h-[22px] w-[22px] rounded"
                  style={{
                    background: c ? `color-mix(in srgb, var(--primary) ${Math.round(15 + (c.visitors / max) * 85)}%, transparent)` : "transparent",
                  }}
                />
              );
            })}
            <span className="pl-2 text-[11px] leading-[22px] text-muted-foreground">⌀ {byDow[i]}</span>
          </Fragment>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Stĺpec = týždeň, vpravo priemer za daný deň v týždni.</p>
    </div>
  );
}
