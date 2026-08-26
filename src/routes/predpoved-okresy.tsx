import { useEffect, useMemo } from "react";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { CloudSun, Gauge, Loader2, RotateCw } from "lucide-react";
import { DISTRICT_CENTERS, districtCenter } from "@/lib/district-centers";
import { fetchDistrictForecast } from "@/lib/district-forecast.data";
import {
  getDistrictForecast,
} from "@/lib/district-forecast.functions";
import type { DistrictForecast, ModelDay } from "@/lib/district-forecast.types";
import { getProfile } from "@/lib/profiles.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import { Button } from "@/components/ui/button";
import { lazyRetry } from "@/lib/lazy-retry";
import { ClientOnly } from "@tanstack/react-router";
import { Suspense } from "react";

const HourlyForecast = lazyRetry(() => import("@/components/HourlyForecast"));
const RainNowcast = lazyRetry(() => import("@/components/RainNowcast"));

export const Route = createFileRoute("/predpoved-okresy")({
  validateSearch: (search: Record<string, unknown>) => ({
    okres: typeof search["okres"] === "string" ? (search["okres"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/predpoved-okresy" },
      { title: "Predpoveď na 3 dni podľa okresov — modely | SWS" },
      {
        name: "description",
        content:
          "Klikni na svoj okres a porovnaj predpovedné modely: teploty, zrážky, šanca na búrky a vietor na najbližšie 3 dni.",
      },
      { property: "og:title", content: "Predpoveď na 3 dni pre každý okres" },
      {
        property: "og:description",
        content: "Porovnanie modelov ICON, ICON-D2, ECMWF, GFS, ARPEGE, UKMO a HARMONIE pre okresy SR.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/predpoved-okresy" }],
  }),
  component: DistrictForecastPage,
});

function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

function agg(days: ModelDay[], key: keyof ModelDay) {
  const values = days
    .map((d) => d[key])
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (!values.length) return null;
  return { med: median(values)!, min: Math.min(...values), max: Math.max(...values) };
}

function fmt(v: number | null | undefined, unit = "", digits = 0): string {
  if (v == null) return "–";
  return `${v.toFixed(digits)}${unit}`;
}

function stormLabel(chance: number | null): { text: string; className: string } {
  if (chance == null) return { text: "–", className: "text-muted-foreground" };
  if (chance >= 60) return { text: `vysoká (${chance} %)`, className: "text-destructive" };
  if (chance >= 30) return { text: `stredná (${chance} %)`, className: "text-amber-500" };
  if (chance >= 10) return { text: `nízka (${chance} %)`, className: "text-primary" };
  return { text: "žiadna", className: "text-muted-foreground" };
}

/** Zhoda modelov pre daný deň: rozptyl teplôt + jednotnosť v zrážkach a búrkach. */
function agreement(days: ModelDay[]) {
  const temps = days
    .map((d) => d.tempMax)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (temps.length < 2) return null;

  const spread = Math.max(...temps) - Math.min(...temps);
  const tempScore = Math.max(0, Math.min(1, (6 - spread) / 4));

  const wet = days.filter((d) => (d.precipProb ?? 0) >= 40 || (d.precipSum ?? 0) >= 1).length;
  const wetRatio = wet / days.length;
  const precipScore = Math.max(0, (Math.max(wetRatio, 1 - wetRatio) - 0.5) * 2);

  const stormy = days.filter((d) => (d.stormChance ?? 0) >= 30).length;
  const stormRatio = stormy / days.length;
  const stormScore = Math.max(0, (Math.max(stormRatio, 1 - stormRatio) - 0.5) * 2);

  const score = 0.45 * tempScore + 0.35 * precipScore + 0.2 * stormScore;
  const level = score >= 0.7 ? "high" : score >= 0.4 ? "mid" : "low";
  return {
    level,
    score,
    spread,
    wet,
    stormy,
    total: days.length,
  } as const;
}

const AGREEMENT_STYLE = {
  high: { text: "Vysoká zhoda modelov", className: "border-primary/40 bg-primary/10 text-primary" },
  mid: {
    text: "Čiastočná zhoda modelov",
    className: "border-amber-500/40 bg-amber-500/10 text-amber-500",
  },
  low: {
    text: "Modely sa rozchádzajú",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
} as const;

function dayLabel(date: string, index: number): string {
  if (index === 0) return "Dnes";
  if (index === 1) return "Zajtra";
  return new Date(`${date}T12:00:00`).toLocaleDateString("sk-SK", {
    weekday: "long",
    day: "numeric",
    month: "numeric",
  });
}

function DistrictForecastPage() {
  usePageView("page", "predpoved-okresy");
  const location = useLocation();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { isAuthed } = useCurrentUser();
  const fetchProfile = useServerFn(getProfile);
  const fetchForecast = useServerFn(getDistrictForecast);
  const { data: profile } = useQuery({
    queryKey: ["profile-home-okres"],
    queryFn: () => fetchProfile(),
    enabled: isAuthed,
  });

  const okres = search.okres ?? null;

  useEffect(() => {
    const home = (profile as { home_okres?: string | null } | undefined)?.home_okres;
    if (!okres && home) {
      void navigate({ search: { okres: home }, replace: true });
    }
  }, [profile, okres, navigate]);

  const setOkres = (name: string) => {
    void navigate({ search: { okres: name }, replace: true });
  };

  const { data, isLoading, isError, isFetching, refetch } = useQuery<DistrictForecast>({
    queryKey: ["district-forecast", okres],
    queryFn: async () => {
      if (!okres) throw new Error("Okres nie je vybraný.");
      try {
        return await fetchForecast({ data: { okres } });
      } catch {
        const center = districtCenter(okres);
        if (!center) throw new Error("Okres sa nenašiel.");
        return fetchDistrictForecast(center);
      }
    },
    enabled: !!okres,
    staleTime: 30 * 60_000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1_000 * 2 ** attempt, 4_000),
  });

  const summary = useMemo(() => {
    if (!data) return [];
    return data.dates.map((date, i) => {
      const days = data.models.map((m) => m.days[i]).filter(Boolean) as ModelDay[];
      return {
        date,
        tempMax: agg(days, "tempMax"),
        tempMin: agg(days, "tempMin"),
        precipProb: agg(days, "precipProb"),
        precipSum: agg(days, "precipSum"),
        storm: agg(days, "stormChance"),
        wind: agg(days, "windMax"),
        gust: agg(days, "gustMax"),
        agree: agreement(days),
      };
    });
  }, [data]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
            <CloudSun className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Predpoveď na 3 dni podľa okresov
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Vyber si okres a porovnaj, čo hovoria jednotlivé predpovedné modely – teploty, zrážky,
              šanca na búrky a vietor. Dáta sa obnovujú trikrát denne.
            </p>
          </div>
        </div>
        <ShareButtons
          url={`https://swsko.sk${location.pathname}`}
          title="Predpoveď na 3 dni podľa okresov — SWS"
          variant="compact"
        />
      </header>

      <div className="max-w-md">
        <div>
          <label
            htmlFor="okres-select"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Okres
          </label>
          <select
            id="okres-select"
            value={okres ?? ""}
            onChange={(e) => setOkres(e.target.value)}
            className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary"
          >
            <option value="" disabled>
              Vyber okres…
            </option>
            {DISTRICT_CENTERS.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!okres ? (
        <div className="mt-8 rounded-xl border border-border bg-card/60 p-10 text-center text-muted-foreground">
          Vyber okres a zobrazíme predpoveď na najbližšie tri dni.
        </div>
      ) : isLoading ? (
        <div className="mt-8 flex items-center justify-center rounded-xl border border-border bg-card/60 p-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : isError || !data ? (
        <div className="mt-8 rounded-xl border border-border bg-card/60 p-10 text-center text-muted-foreground">
          <p>Predpoveď sa nepodarilo načítať.</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => void refetch()}>
            <RotateCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Skúsiť znova
          </Button>
        </div>
      ) : (
        <>
          <section className="mt-6">
            <ClientOnly fallback={null}>
              <Suspense fallback={null}>
                <RainNowcast okres={okres} />
              </Suspense>
            </ClientOnly>
          </section>


          <section className="mt-8">
            <h2 className="mb-3 text-lg font-semibold">
              Okres {data.okres} – zhoda modelov
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {summary.map((s, i) => (
                <div key={s.date} className="rounded-xl border border-border bg-card/60 p-4">
                  <p className="text-xs uppercase tracking-widest text-muted-foreground">
                    {dayLabel(s.date, i)}
                  </p>
                  <p className="mt-2 text-2xl font-bold">
                    {fmt(s.tempMax?.med, " °C")}
                    <span className="ml-2 text-base font-medium text-muted-foreground">
                      / {fmt(s.tempMin?.med, " °C")}
                    </span>
                  </p>
                  {s.tempMax ? (
                    <p className="text-xs text-muted-foreground">
                      modely {fmt(s.tempMax.min, "")}–{fmt(s.tempMax.max, " °C")} (max),{" "}
                      {fmt(s.tempMin?.min, "")}–{fmt(s.tempMin?.max, " °C")} (min)
                    </p>
                  ) : null}
                  {s.agree ? (
                    <div className="mt-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${AGREEMENT_STYLE[s.agree.level].className}`}
                        title={`Rozptyl max. teploty ${s.agree.spread.toFixed(1)} °C · ${s.agree.wet} zo ${s.agree.total} modelov hlási zrážky · ${s.agree.stormy} zo ${s.agree.total} búrky`}
                      >
                        <Gauge className="h-3.5 w-3.5" />
                        {AGREEMENT_STYLE[s.agree.level].text} · {Math.round(s.agree.score * 100)} %
                      </span>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        rozptyl {s.agree.spread.toFixed(1)} °C · zrážky {s.agree.wet}/
                        {s.agree.total} modelov · búrky {s.agree.stormy}/{s.agree.total}
                      </p>
                    </div>
                  ) : null}
                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Zrážky</dt>
                      <dd className="text-right">
                        {fmt(s.precipProb?.med, " %")}
                        <span className="text-muted-foreground">
                          {" "}
                          · {fmt(s.precipSum?.med, " mm", 1)}
                        </span>
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Búrky</dt>
                      <dd
                        className={`text-right font-medium ${
                          stormLabel(s.storm ? Math.round(s.storm.med) : null).className
                        }`}
                      >
                        {stormLabel(s.storm ? Math.round(s.storm.med) : null).text}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Vietor</dt>
                      <dd className="text-right">
                        {fmt(s.wind?.med, " km/h")}
                        <span className="text-muted-foreground">
                          {" "}
                          · nárazy {fmt(s.gust?.med, " km/h")}
                        </span>
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-8">
            <ClientOnly
              fallback={<div className="h-64 animate-pulse rounded-xl border border-border bg-card/40" />}
            >
              <Suspense
                fallback={
                  <div className="h-64 animate-pulse rounded-xl border border-border bg-card/40" />
                }
              >
                <HourlyForecast okres={okres} />
              </Suspense>
            </ClientOnly>
          </section>



          <section className="mt-8">
            <h2 className="mb-3 text-lg font-semibold">Porovnanie modelov</h2>
            <div className="overflow-x-auto rounded-xl border border-border bg-card/60">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3">Model</th>
                    {data.dates.map((d, i) => (
                      <th key={d} className="px-4 py-3">
                        {dayLabel(d, i)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.models.map((m) => (
                    <tr key={m.id} className="border-b border-border/60 last:border-0">
                      <th scope="row" className="px-4 py-3 text-left font-medium">
                        {m.label}
                      </th>
                      {data.dates.map((date, i) => {
                        const d = m.days[i];
                        const storm = stormLabel(d?.stormChance ?? null);
                        return (
                          <td key={date} className="px-4 py-3 align-top">
                            <div className="font-semibold">
                              {fmt(d?.tempMax, " °C")} / {fmt(d?.tempMin, " °C")}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              zrážky {fmt(d?.precipProb, " %")} · {fmt(d?.precipSum, " mm", 1)}
                            </div>
                            <div className={`text-xs ${storm.className}`}>búrky {storm.text}</div>
                            <div className="text-xs text-muted-foreground">
                              vietor {fmt(d?.windMax, " km/h")} · nárazy {fmt(d?.gustMax, " km/h")}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Zdroj dát: Open-Meteo (ICON/DWD, ICON-D2, ECMWF IFS, GFS/NOAA, ARPEGE, UKMO, HARMONIE). Šanca
              na búrky je odhad z modelovej energie CAPE a zrážok. Aktualizované{" "}
              {new Date(data.updatedAt).toLocaleString("sk-SK", {
                timeZone: "Europe/Bratislava",
                dateStyle: "short",
                timeStyle: "short",
              })}
              .
            </p>
          </section>
        </>
      )}
    </div>
  );
}
