import { createFileRoute, ClientOnly, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { FeatureCollection } from "geojson";
import { ArrowLeftIcon, Loader2Icon, MapPinnedIcon } from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getUserGeoStats } from "@/lib/stats.functions";
import type { DailySignups } from "@/lib/user-geo-stats";
import type { UserGeoMetric, UserGeoView } from "@/components/UserGeoMap";

const UserGeoMap = lazy(() => import("@/components/UserGeoMap"));

export const Route = createFileRoute("/_authenticated/admin/registrovani")({
  component: RegisteredUsersPage,
  head: () => ({
    meta: [
      { title: "Registrovaní používatelia | Administrácia" },
      {
        name: "description",
        content: "Mapa a štatistika registrovaných používateľov podľa okresov.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

const nf = new Intl.NumberFormat("sk-SK", { maximumFractionDigits: 1 });

const TOOLTIP_STYLE = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
};
const AXIS_TICK = { fontSize: 11, fill: "var(--muted-foreground)" };
const shortDay = (d: string) => `${Number(d.slice(8, 10))}. ${Number(d.slice(5, 7))}.`;
const longDay = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

type SignupRange = "30" | "90" | "all";

function SignupsChart({ daily, total }: { daily: DailySignups[]; total: number }) {
  const [range, setRange] = useState<SignupRange>("30");
  const { chart, sum, best } = useMemo(() => {
    // Celkový počet ku dňu = všetci registrovaní mínus tí, čo pribudli neskôr.
    let running = total - daily.reduce((a, d) => a + d.count, 0);
    const all = daily.map((d) => {
      running += d.count;
      return { ...d, label: shortDay(d.day), cum: running };
    });
    const chart = range === "all" ? all : all.slice(-Number(range));
    const sum = chart.reduce((a, d) => a + d.count, 0);
    const best = chart.reduce<(typeof chart)[number] | null>(
      (b, d) => (d.count > (b?.count ?? 0) ? d : b),
      null,
    );
    return { chart, sum, best };
  }, [daily, total, range]);

  if (!daily.length) return null;
  return (
    <div className="mt-6 rounded-xl border border-border/60 bg-card/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Registrácie po dňoch</h2>
        <Toggle
          label="Obdobie"
          value={range}
          onChange={setRange}
          options={[
            { value: "30", label: "30 dní" },
            { value: "90", label: "90 dní" },
            { value: "all", label: "Všetko" },
          ]}
        />
      </div>
      <div className="mt-3 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chart} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border)"
              opacity={0.5}
              vertical={false}
            />
            <XAxis dataKey="label" tick={AXIS_TICK} stroke="var(--border)" minTickGap={24} />
            <YAxis yAxisId="n" tick={AXIS_TICK} stroke="var(--border)" allowDecimals={false} />
            <YAxis
              yAxisId="cum"
              orientation="right"
              tick={AXIS_TICK}
              stroke="var(--border)"
              allowDecimals={false}
              domain={["dataMin", "dataMax"]}
              width={44}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelFormatter={(_, p) => (p?.[0] ? longDay(p[0].payload.day) : "")}
              formatter={(v, name) => [
                nf.format(Number(v)),
                name === "cum" ? "Celkom" : "Nové registrácie",
              ]}
            />
            <Bar
              yAxisId="n"
              dataKey="count"
              fill="var(--chart-1)"
              radius={[3, 3, 0, 0]}
              maxBarSize={18}
            />
            <Line
              yAxisId="cum"
              type="monotone"
              dataKey="cum"
              stroke="var(--chart-4)"
              strokeWidth={1.5}
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Stĺpce = nové registrácie v daný deň (os vľavo), čiara = celkový počet (os vpravo). Za
        obdobie spolu {nf.format(sum)}
        {best ? `, najviac ${longDay(best.day)} (${nf.format(best.count)}).` : "."}
      </p>
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/50 p-4">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1.5 text-2xl font-bold sm:text-3xl">{nf.format(value)}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Toggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-lg border border-border/60 p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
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

function RegisteredUsersPage() {
  const fetchStats = useServerFn(getUserGeoStats);
  const { data, isLoading, error } = useQuery({
    queryKey: ["user-geo-stats"],
    queryFn: () => fetchStats(),
    staleTime: 5 * 60_000,
  });
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [metric, setMetric] = useState<UserGeoMetric>("users");
  const [view, setView] = useState<UserGeoView>("okresy");

  useEffect(() => {
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then(setGeo)
      .catch(() => {});
  }, []);

  const rows = useMemo(() => {
    const list = (data?.okresy ?? []).filter((o) => o.users > 0);
    return metric === "users"
      ? list
      : [...list].sort((a, b) => b.score - a.score || b.users - a.users);
  }, [data, metric]);
  const empty = useMemo(() => (data?.okresy ?? []).filter((o) => o.users === 0), [data]);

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
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground">
          <MapPinnedIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Registrovaní používatelia</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kde máme registrovaných ľudí podľa okresu v profile a kde sú najaktívnejší.
          </p>
        </div>
      </header>

      {isLoading && (
        <div className="mt-8 flex justify-center">
          <Loader2Icon className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Štatistiku registrovaných sa nepodarilo načítať.
        </p>
      )}

      {data && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Registrovaní" value={data.total} hint={`+${data.new30} za 30 dní`} />
            <Kpi
              label="S okresom v profile"
              value={data.located}
              hint={`${data.total - data.located} bez okresu – na mape nie sú`}
            />
            <Kpi
              label="Aktívni za 30 dní"
              value={data.active30}
              hint={`${data.active7} za posledných 7 dní`}
            />
            <Kpi
              label="So zapnutými upozorneniami"
              value={data.push}
              hint={`${data.reports30} hlásení za 30 dní`}
            />
          </div>

          <SignupsChart daily={data.daily} total={data.total} />

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Toggle
              label="Čo mapa ukazuje"
              value={metric}
              onChange={setMetric}
              options={[
                { value: "users", label: "Počet registrovaných" },
                { value: "score", label: "Aktivita" },
              ]}
            />
            <Toggle
              label="Spôsob zobrazenia"
              value={view}
              onChange={setView}
              options={[
                { value: "okresy", label: "Okresy" },
                { value: "heat", label: "Heat mapa" },
              ]}
            />
          </div>

          <div className="mt-3">
            <ClientOnly
              fallback={
                <div className="aspect-[4/3] rounded-xl border border-border bg-card/40 sm:aspect-[2/1]" />
              }
            >
              <Suspense
                fallback={
                  <div className="aspect-[4/3] rounded-xl border border-border bg-card/40 sm:aspect-[2/1]" />
                }
              >
                {geo ? (
                  <UserGeoMap geo={geo} okresy={data.okresy} metric={metric} view={view} />
                ) : (
                  <div className="aspect-[4/3] rounded-xl border border-border bg-card/40 sm:aspect-[2/1]" />
                )}
              </Suspense>
            </ClientOnly>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Fialová = menej, ružová až žltá = najviac. Čísla pribúdajú po priblížení, ťuknutím na
            okres zobrazíš podrobnosti. Okres sa berie z domovského okresu v profile, inak z prvého
            obľúbeného miesta.
          </p>

          <div className="mt-6 rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="text-sm font-semibold">
              Okresy podľa {metric === "users" ? "počtu registrovaných" : "aktivity"}
            </h2>
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_3rem_3rem_3.5rem] gap-x-2 gap-y-1.5 text-sm sm:grid-cols-[minmax(0,1fr)_5rem_5rem_5rem_5rem_5rem]">
              <div className="text-xs text-muted-foreground">Okres</div>
              <div className="text-right text-xs text-muted-foreground">Ľudia</div>
              <div className="text-right text-xs text-muted-foreground">Aktívni</div>
              <div className="hidden text-right text-xs text-muted-foreground sm:block">
                Upozornenia
              </div>
              <div className="hidden text-right text-xs text-muted-foreground sm:block">
                Hlásenia
              </div>
              <div className="text-right text-xs text-muted-foreground">Skóre</div>
              {rows.map((o) => (
                <div key={o.okres} className="contents">
                  <div className="truncate font-medium">{o.okres}</div>
                  <div className="text-right tabular-nums">{o.users}</div>
                  <div className="text-right tabular-nums">{o.active30}</div>
                  <div className="hidden text-right tabular-nums sm:block">{o.push}</div>
                  <div className="hidden text-right tabular-nums sm:block">{o.reports30}</div>
                  <div className="text-right font-medium tabular-nums">{nf.format(o.score)}</div>
                </div>
              ))}
            </div>
            <p className="mt-4 border-t border-border/50 pt-3 text-xs text-muted-foreground">
              Aktívni = prihlásenie alebo hlásenie za posledných 30 dní. Skóre aktivity: prihlásenie
              do 7 dní 3 body, do 30 dní 2, do 90 dní 1; zapnuté upozornenia 2 body; každé hlásenie
              za 30 dní pol bodu (najviac 5 na človeka).
            </p>
          </div>

          {empty.length > 0 && (
            <div className="mt-4 rounded-xl border border-border/60 bg-card/40 p-4">
              <h2 className="text-sm font-semibold">
                Okresy bez registrovaného používateľa ({empty.length})
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {empty.map((o) => o.okres).join(", ")}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
