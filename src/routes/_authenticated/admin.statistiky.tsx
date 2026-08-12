import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftIcon, BarChart3Icon, EyeIcon, Loader2Icon } from "lucide-react";
import { getContentStats, type StatsPeriod } from "@/lib/stats.functions";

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
    </div>
  );
}
