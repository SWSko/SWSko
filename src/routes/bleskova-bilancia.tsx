import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { FeatureCollection } from "geojson";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DownloadIcon, Loader2Icon, ZapIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import OkresChoropleth from "@/components/OkresChoropleth";
import { usePageView } from "@/components/ViewCounter";
import { HEAT_SCALES } from "@/lib/heat";
import { getLightningBalance } from "@/lib/lightning-balance.functions";
import { LIGHTNING_PERIOD_LABEL, type LightningPeriod } from "@/lib/lightning-balance";

const PERIODS: LightningPeriod[] = ["today", "yesterday", "d7", "d30", "year"];

export const Route = createFileRoute("/bleskova-bilancia")({
  validateSearch: (search: Record<string, unknown>): { obdobie?: LightningPeriod } => {
    const value = search["obdobie"];
    return PERIODS.includes(value as LightningPeriod) ? { obdobie: value as LightningPeriod } : {};
  },
  head: () => ({
    meta: [
      { title: "Blesková bilancia Slovenska — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Koľko bleskov udrelo na Slovensku dnes, včera, za týždeň a za celý rok. Mapa okresov s najväčším počtom výbojov.",
      },
      { property: "og:title", content: "Blesková bilancia Slovenska — SWS" },
      {
        property: "og:description",
        content: "Počty zaznamenaných bleskových výbojov na Slovensku po dňoch a okresoch.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/bleskova-bilancia" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/bleskova-bilancia" }],
  }),
  component: LightningBalancePage,
});

const nf = new Intl.NumberFormat("sk-SK");
const skDay = (iso: string, long = false) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
    ...(long ? { year: "numeric" as const } : {}),
  });

function Kpi({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/50 p-4">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1.5 text-2xl font-bold tabular-nums sm:text-3xl">{nf.format(value)}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function LightningBalancePage() {
  usePageView("page", "bleskova-bilancia");
  const { obdobie } = Route.useSearch();
  const period: LightningPeriod = obdobie ?? "d7";
  const navigate = Route.useNavigate();
  const fetchBalance = useServerFn(getLightningBalance);
  const { data, isLoading, error } = useQuery({
    queryKey: ["lightning-balance"],
    queryFn: () => fetchBalance(),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then(setGeo)
      .catch(() => {});
  }, []);

  const ranked = useMemo(
    () =>
      (data?.okresy ?? [])
        .map((o) => ({ okres: o.okres, strikes: o[period] }))
        .filter((o) => o.strikes > 0)
        .sort((a, b) => b.strikes - a.strikes),
    [data, period],
  );
  const values = useMemo(
    () => Object.fromEntries(ranked.map((o) => [o.okres, o.strikes])),
    [ranked],
  );
  const chart = useMemo(
    () => (data?.days ?? []).map((d) => ({ ...d, label: skDay(d.day) })),
    [data],
  );
  const maxRank = ranked[0]?.strikes ?? 1;

  async function download() {
    if (!data) return;
    setBusy(true);
    try {
      const { exportLightningImage } = await import("@/lib/lightning-balance-image");
      await exportLightningImage({
        svgId: "lightning-balance-map",
        period: LIGHTNING_PERIOD_LABEL[period].toLowerCase(),
        total: data[period],
        top: ranked,
        date: new Date().toLocaleDateString("sk-SK"),
      });
    } catch {
      toast.error("Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <ZapIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Blesková bilancia</h1>
          <p className="text-sm text-muted-foreground">
            Koľko bleskových výbojov sme zaznamenali nad Slovenskom ·{" "}
            <Link to="/blesky" className="text-primary hover:underline">
              živá mapa bleskov
            </Link>
          </p>
        </div>
      </header>

      {isLoading && (
        <div className="mt-10 flex justify-center">
          <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Bleskovú bilanciu sa nepodarilo načítať. Skús to o chvíľu znova.
        </p>
      )}

      {data && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Dnes" value={data.today} />
            <Kpi label="Včera" value={data.yesterday} />
            <Kpi
              label="Posledných 7 dní"
              value={data.d7}
              hint={`${nf.format(data.d30)} za 30 dní`}
            />
            <Kpi
              label="Tento rok"
              value={data.year}
              {...(data.bestDay
                ? { hint: `najviac ${skDay(data.bestDay.day)}: ${nf.format(data.bestDay.strikes)}` }
                : {})}
            />
          </div>

          <section className="mt-6 rounded-xl border border-border/60 bg-card/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Okresy podľa počtu výbojov</h2>
              <div
                role="group"
                aria-label="Obdobie"
                className="flex flex-wrap rounded-lg border border-border/60 p-0.5"
              >
                {PERIODS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={period === p}
                    onClick={() => navigate({ to: ".", search: { obdobie: p }, replace: true })}
                    className={`rounded-md px-2.5 py-1.5 text-sm transition-colors ${
                      period === p
                        ? "bg-primary/15 text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {LIGHTNING_PERIOD_LABEL[p]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              {geo ? (
                <OkresChoropleth
                  id="lightning-balance-map"
                  geo={geo}
                  values={values}
                  stops={HEAT_SCALES.lightning}
                  unit="výbojov"
                />
              ) : (
                <div className="aspect-[2/1] rounded-lg bg-muted/30" />
              )}
            </div>

            {ranked.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Za obdobie „{LIGHTNING_PERIOD_LABEL[period].toLowerCase()}“ sme nad Slovenskom
                nezaznamenali žiadny výboj.
              </p>
            ) : (
              <ol className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
                {ranked.slice(0, 10).map((o, i) => (
                  <li
                    key={o.okres}
                    className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-2"
                  >
                    <span className="text-right text-xs text-muted-foreground">{i + 1}.</span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{o.okres}</div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted/40">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${(o.strikes / maxRank) * 100}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">
                      {nf.format(o.strikes)}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            <div className="mt-4 border-t border-border/50 pt-3">
              <Button variant="outline" size="sm" onClick={download} disabled={busy || !geo}>
                {busy ? (
                  <Loader2Icon className="h-4 w-4 animate-spin" />
                ) : (
                  <DownloadIcon className="h-4 w-4" />
                )}
                Stiahnuť obrázok ({LIGHTNING_PERIOD_LABEL[period].toLowerCase()})
              </Button>
            </div>
          </section>

          <section className="mt-4 rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="text-sm font-semibold">Výboje po dňoch – posledných 30 dní</h2>
            <div className="mt-3 h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    opacity={0.5}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    stroke="var(--border)"
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    stroke="var(--border)"
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    cursor={{ fill: "var(--accent)", opacity: 0.3 }}
                    formatter={(v) => [nf.format(Number(v)), "Výboje"]}
                  />
                  <Bar dataKey="strikes" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <p className="mt-4 text-xs text-muted-foreground">
            Dáta: Blitzortung.org. Počty sú orientačné – ide o výboje, ktoré náš web zachytil pri
            pravidelnom zbere, nie o úplný oficiálny záznam; pri silných búrkach môže byť skutočný
            počet vyšší.
            {data.firstDay
              ? ` Denné súčty vedieme od ${skDay(data.firstDay, true)}, staršie búrky v bilancii nie sú.`
              : " Denné súčty sa začali viesť len nedávno, bilancia sa naplní s prvými búrkami."}
          </p>
        </>
      )}
    </div>
  );
}
