import ForecastTabs from "@/components/ForecastTabs";
import { Suspense, useMemo, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Gauge,
  Loader2,
  RotateCw,
} from "lucide-react";
import { findDistrict, forecastPoint } from "@/lib/district-lookup";
import DistrictPicker from "@/components/DistrictPicker";
import { dayRisks, type Risk } from "@/lib/forecast-risks";
import { COUNTRIES, type CountryCode } from "@/lib/countries";
import { FORECAST_DAYS, fetchDistrictForecast, withOwnModels } from "@/lib/district-forecast.data";
import type { DistrictForecast, ModelDay, PrecipType } from "@/lib/district-forecast.types";
import { consensusCode, weatherCodeInfo } from "@/lib/weather-code";
import HomeLatestForecast from "@/components/HomeLatestForecast";
import ShareButtons from "@/components/ShareButtons";
import DistrictForecastImageButton from "@/components/DistrictForecastImageButton";
import { Button } from "@/components/ui/button";
import { lazyRetry } from "@/lib/lazy-retry";
import { fmtC } from "@/lib/format-num";

const CurrentConditions = lazyRetry(() => import("@/components/CurrentConditions"));
const HourlyForecast = lazyRetry(() => import("@/components/HourlyForecast"));
const ModelCompareChart = lazyRetry(() => import("@/components/ModelCompareChart"));
const RainNowcast = lazyRetry(() => import("@/components/RainNowcast"));
const TextForecast = lazyRetry(() => import("@/components/TextForecast"));
const DistrictOverviewMap = lazyRetry(() => import("@/components/DistrictOverviewMap"));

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

/** Číslo so slovenskou čiarkou a typografickým mínusom: −4,5 */
function num(v: number, digits = 0): string {
  const s = Math.abs(v).toFixed(digits).replace(".", ",");
  return v < 0 && /[1-9]/.test(s) ? `−${s}` : s;
}

/** Hodnota s jednotkou, alebo null (chýbajúce hodnoty sa nezobrazujú). */
function val(v: number | null | undefined, unit: string, digits = 0): string | null {
  return v == null ? null : `${num(v, digits)} ${unit}`;
}

/** Rozsah „−7 až −4 °C“; pri zhode jedna hodnota. */
function range(
  lo: number | null | undefined,
  hi: number | null | undefined,
  unit: string,
  digits = 0,
) {
  if (lo == null || hi == null) return val(lo ?? hi, unit, digits);
  const a = num(lo, digits);
  const b = num(hi, digits);
  return a === b ? `${a} ${unit}` : `${a} až ${b} ${unit}`;
}

const join = (...parts: Array<string | null | false | undefined>) =>
  parts.filter(Boolean).join(" · ");

/** Prevládajúci typ zrážok medzi modelmi, ktoré zrážky majú. */
function consensusType(days: ModelDay[]): PrecipType | null {
  const counts = new Map<PrecipType, number>();
  for (const d of days)
    if (d.precipType && (d.precipSum ?? 0) >= 0.5)
      counts.set(d.precipType, (counts.get(d.precipType) ?? 0) + 1);
  let best: PrecipType | null = null;
  for (const [t, n] of counts) if (!best || n > counts.get(best)!) best = t;
  return best;
}

function DayIcon({
  code,
  className = "h-6 w-6",
}: { code: number | null } & { className?: string }) {
  const info = weatherCodeInfo(code);
  if (!info) return null;
  return <info.Icon className={`${className} shrink-0 text-primary`} aria-label={info.label} />;
}

function stormLabel(chance: number | null): { text: string; className: string } | null {
  if (chance == null) return null;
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
  return { level, score, spread, wet, stormy, total: days.length } as const;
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

/** Krátky názov dňa pre mobil: Dnes, Zajtra, So 12. */
function shortDay(date: string, index: number): string {
  if (index === 0) return "Dnes";
  if (index === 1) return "Zajtra";
  const d = new Date(`${date}T12:00:00`);
  const wd = d.toLocaleDateString("sk-SK", { weekday: "short" });
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} ${d.getDate()}.`;
}

export type DistrictForecastViewProps = {
  country: CountryCode;
  okres: string | null;
  onOkresChange: (name: string) => void;
  /** výber obce (len SK) → vlastná stránka obce */
  onObecChange?: (obec: string, okres: string) => void;
  shareUrl: string;
  /** domáci okres z profilu – tlačidlo „Môj okres“ */
  homeOkres?: string | null;
};

/** Štítky rizikového počasia na karte dňa. */
function RiskBadges({ risks, className = "" }: { risks: Risk[]; className?: string }) {
  if (!risks.length) return null;
  return (
    <ul className={`flex flex-wrap gap-1.5 ${className}`} aria-label="Na čo si dať pozor">
      {risks.map((r) => (
        <li
          key={r.id}
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
            r.level === "danger"
              ? "border-destructive/50 bg-destructive/15 text-destructive"
              : "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400"
          }`}
        >
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
          {r.label}
        </li>
      ))}
    </ul>
  );
}

/** Spoločné zobrazenie trojdňovej predpovede podľa okresov (SK aj ČR). */
export default function DistrictForecastView({
  country,
  okres,
  onOkresChange,
  onObecChange,
  shareUrl,
  homeOkres,
}: DistrictForecastViewProps) {
  const countryName = COUNTRIES[country].name;

  const { data, isLoading, isError, isFetching, refetch } = useQuery<DistrictForecast>({
    queryKey: ["district-forecast", country, okres],
    // priamo z prehliadača: server zdieľa denný limit Open-Meteo s inými webmi na hostingu
    queryFn: async () => {
      if (!okres) throw new Error("Okres nie je vybraný.");
      const center = forecastPoint(country, okres);
      if (!center) throw new Error("Okres sa nenašiel.");
      const f = await fetchDistrictForecast(center);
      return country === "SK" ? withOwnModels(f) : f;
    },
    enabled: !!okres,
    staleTime: 30 * 60_000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1_000 * 2 ** attempt, 4_000),
  });

  const [modelDay, setModelDay] = useState(0);
  const summary = useMemo(() => {
    if (!data) return [];
    return data.dates.map((date, i) => {
      const days = data.models.map((m) => m.days[i]).filter(Boolean) as ModelDay[];
      const tempMax = agg(days, "tempMax");
      const tempMin = agg(days, "tempMin");
      const precipSum = agg(days, "precipSum");
      const snowSum = agg(days, "snowSum");
      const type = consensusType(days);
      const storm = agg(days, "stormChance");
      const gust = agg(days, "gustMax");
      return {
        date,
        tempMax,
        tempMin,
        precipProb: agg(days, "precipProb"),
        precipSum,
        snowSum,
        type,
        code: consensusCode(days.map((d) => d.weatherCode)),
        storm,
        wind: agg(days, "windMax"),
        gust,
        // štítky z mediánu modelov – jeden odľahlý model ich nespustí
        risks: dayRisks({
          date,
          tempMin: tempMin?.med ?? null,
          tempMax: tempMax?.med ?? null,
          gust: gust?.med ?? null,
          precip: precipSum?.med ?? null,
          snow: snowSum?.med ?? null,
          storm: storm?.med ?? null,
          type,
        }),
        agree: agreement(days.filter((d) => d.tempMax != null)),
      };
    });
  }, [data]);

  /** porovnanie modelov sa vykreslí až po rozbalení */
  const [pro, setPro] = useState(false);

  const overviewMap =
    country === "SK" ? (
      <ClientOnly fallback={null}>
        <Suspense
          fallback={
            <div className="h-72 animate-pulse rounded-xl border border-border bg-card/40" />
          }
        >
          <DistrictOverviewMap selected={okres} />
        </Suspense>
      </ClientOnly>
    ) : null;

  type Summary = (typeof summary)[number];
  /** Detail dňa – rozsahy modelov, zhoda, zrážky, sneh, búrky, vietor (karta na PC aj rozkliknutý riadok na mobile). */
  const dayBody = (s: Summary) => {
    const storm = stormLabel(s.storm ? Math.round(s.storm.med) : null);
    const snowy = (s.snowSum?.max ?? 0) >= 0.5;
    const precip = join(val(s.precipProb?.med, "%"), val(s.precipSum?.med, "mm", 1));
    const wind = join(
      val(s.wind?.med, "km/h"),
      s.gust ? `nárazy ${val(s.gust.med, "km/h")}` : null,
    );
    return (
      <>
        {s.tempMax ? (
          <p className="text-xs text-muted-foreground">
            max {range(s.tempMax.min, s.tempMax.max, "°C")}
            {s.tempMin ? <> · min {range(s.tempMin.min, s.tempMin.max, "°C")}</> : null}
          </p>
        ) : null}
        {s.agree ? (
          <div className="mt-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${AGREEMENT_STYLE[s.agree.level].className}`}
              title={`Rozptyl max. teploty ${fmtC(s.agree.spread)} · ${s.agree.wet} zo ${s.agree.total} modelov hlási zrážky · ${s.agree.stormy} zo ${s.agree.total} búrky`}
            >
              <Gauge className="h-3.5 w-3.5" />
              {AGREEMENT_STYLE[s.agree.level].text} · {Math.round(s.agree.score * 100)} %
            </span>
            <p className="mt-1 text-[11px] text-muted-foreground">
              rozptyl {fmtC(s.agree.spread)} · zrážky {s.agree.wet}/{s.agree.total} modelov · búrky{" "}
              {s.agree.stormy}/{s.agree.total}
            </p>
          </div>
        ) : null}
        <dl className="mt-3 space-y-1.5 text-sm">
          {precip ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Zrážky</dt>
              <dd className="text-right">
                {precip}
                {s.type ? (
                  <span className="block text-xs text-muted-foreground">{s.type}</span>
                ) : null}
              </dd>
            </div>
          ) : null}
          {snowy ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Nový sneh</dt>
              <dd className="text-right">
                {s.snowSum!.min < 0.5
                  ? `do ${val(s.snowSum!.max, "cm", s.snowSum!.max < 10 ? 1 : 0)}`
                  : range(s.snowSum!.min, s.snowSum!.max, "cm")}
              </dd>
            </div>
          ) : null}
          {storm ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Búrky</dt>
              <dd className={`text-right font-medium ${storm.className}`}>{storm.text}</dd>
            </div>
          ) : null}
          {wind ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Vietor</dt>
              <dd className="text-right">{wind}</dd>
            </div>
          ) : null}
        </dl>
      </>
    );
  };

  return (
    // Poradie: miesto → teraz → text → dni → hodiny → porovnanie modelov (zbalené).
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-5 px-4 py-6 sm:gap-8 sm:px-6 sm:py-10">
      {country === "SK" ? <ForecastTabs active="place" /> : null}
      <header className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3 sm:gap-4">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow sm:h-12 sm:w-12">
            <CloudSun className="h-5 w-5 sm:h-6 sm:w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
              {okres && findDistrict(country, okres)
                ? `Počasie ${okres} – predpoveď na ${FORECAST_DAYS} dní`
                : country === "SK"
                  ? "Predpoveď pre tvoju obec"
                  : `Predpoveď na ${FORECAST_DAYS} dní podľa okresov${country === "CZ" ? " (Česko)" : ""}`}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Automatická predpoveď z modelov, bez úpravy meteorológom.
            </p>
          </div>
        </div>
        <ShareButtons
          url={shareUrl}
          title={`Predpoveď na ${FORECAST_DAYS} dní podľa okresov — ${countryName} | SWS`}
          variant="button"
        />
      </header>

      <div>
        <DistrictPicker
          country={country}
          okres={okres}
          onChange={onOkresChange}
          onObecChange={onObecChange}
          homeOkres={homeOkres ?? null}
        />
      </div>

      {!okres ? (
        country === "SK" ? (
          <>
            <p className="text-sm text-muted-foreground">
              Napíš svoju obec alebo okres. Nabudúce sa ti predpoveď otvorí rovno pre toto miesto.
            </p>
            <section className="empty:hidden">
              <HomeLatestForecast className="w-full" />
            </section>
            {overviewMap}
          </>
        ) : (
          <div className="rounded-xl border border-border bg-card/60 p-10 text-center text-muted-foreground">
            Vyber okres a zobrazíme predpoveď na najbližších {FORECAST_DAYS} dní.
          </div>
        )
      ) : isLoading ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card/60 p-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : isError || !data ? (
        <div className="rounded-xl border border-border bg-card/60 p-10 text-center text-muted-foreground">
          <p>Predpoveď sa nepodarilo načítať.</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => void refetch()}>
            <RotateCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Skúsiť znova
          </Button>
        </div>
      ) : (
        <>
          <section className="empty:hidden">
            <ClientOnly fallback={null}>
              <Suspense fallback={null}>
                <div className="space-y-3">
                  <CurrentConditions okres={okres} country={country} />
                  <RainNowcast okres={okres} country={country} />
                </div>
              </Suspense>
            </ClientOnly>
          </section>

          <section className="empty:hidden">
            <ClientOnly fallback={null}>
              <Suspense fallback={null}>
                <TextForecast okres={okres} country={country} />
              </Suspense>
            </ClientOnly>
          </section>

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Najbližších {FORECAST_DAYS} dní</h2>
              <ClientOnly fallback={null}>
                <DistrictForecastImageButton
                  okres={data.okres}
                  shareUrl={shareUrl}
                  days={summary.map((s, i) => ({
                    label: shortDay(s.date, i),
                    // pri „Po 21.“ je dátum už v názve dňa
                    date:
                      i < 2
                        ? new Date(`${s.date}T12:00:00`).toLocaleDateString("sk-SK", {
                            day: "numeric",
                            month: "numeric",
                          })
                        : "",
                    code: s.code,
                    tmax: s.tempMax?.med ?? null,
                    tmin: s.tempMin?.med ?? null,
                    precip: s.precipSum?.med ?? null,
                    snow: s.snowSum?.med ?? null,
                    storm: s.storm?.med ?? null,
                    gust: s.gust?.med ?? null,
                    risk: s.risks[0]?.label ?? null,
                  }))}
                />
              </ClientOnly>
            </div>
            {/* mobil: kompaktné riadky, detail po rozkliknutí */}
            <div className="space-y-2 sm:hidden">
              {summary.map((s, i) => {
                const snowShort =
                  // len keď ho čaká väčšina modelov; rozsah je v detaile dňa
                  (s.snowSum?.med ?? 0) >= 0.5 ? val(s.snowSum!.med, "cm", 1) : null;
                const rainShort =
                  (s.precipSum?.med ?? 0) >= 0.1 ? val(s.precipSum!.med, "mm", 1) : null;
                return (
                  <details
                    key={s.date}
                    className="group rounded-xl border border-border bg-card/60"
                  >
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
                      <span className="w-16 shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {shortDay(s.date, i)}
                        {i === 0 ? (
                          <span className="block text-[10px] font-normal normal-case tracking-normal">
                            celý deň
                          </span>
                        ) : null}
                      </span>
                      <DayIcon code={s.code} className="h-6 w-6" />
                      <span className="text-lg font-bold">
                        {s.tempMax ? val(s.tempMax.med, "°") : ""}
                        {s.tempMin ? (
                          <span className="ml-1 text-sm font-medium text-muted-foreground">
                            / {val(s.tempMin.med, "°")}
                          </span>
                        ) : null}
                      </span>
                      <span className="ml-auto text-right text-xs leading-tight text-muted-foreground">
                        {snowShort ? (
                          <span className="block text-sky-300">sneh {snowShort}</span>
                        ) : null}
                        {rainShort ? <span className="block">{rainShort}</span> : null}
                      </span>
                      <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                      <RiskBadges risks={s.risks} className="w-full" />
                    </summary>
                    <div className="border-t border-border/60 px-3 pb-3 pt-2">{dayBody(s)}</div>
                  </details>
                );
              })}
            </div>
            <div className="hidden gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-4">
              {summary.map((s, i) => (
                <div key={s.date} className="rounded-xl border border-border bg-card/60 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">
                      {dayLabel(s.date, i)}
                      {i === 0 ? (
                        <span className="normal-case tracking-normal"> · celý deň</span>
                      ) : null}
                    </p>
                    <DayIcon code={s.code} />
                  </div>
                  {s.tempMax ? (
                    <p className="mt-1 text-2xl font-bold">
                      {val(s.tempMax.med, "°C")}
                      {s.tempMin ? (
                        <span className="ml-2 text-base font-medium text-muted-foreground">
                          / {val(s.tempMin.med, "°C")}
                        </span>
                      ) : null}
                    </p>
                  ) : null}
                  <RiskBadges risks={s.risks} className="mt-2" />
                  {dayBody(s)}
                </div>
              ))}
            </div>
          </section>

          <section className="min-w-0">
            <ClientOnly
              fallback={
                <div className="h-64 animate-pulse rounded-xl border border-border bg-card/40" />
              }
            >
              <Suspense
                fallback={
                  <div className="h-64 animate-pulse rounded-xl border border-border bg-card/40" />
                }
              >
                <HourlyForecast okres={okres} country={country} />
              </Suspense>
            </ClientOnly>
          </section>

          <details
            className="group/pro min-w-0 rounded-xl border border-border bg-card/40"
            onToggle={(e) => {
              if (e.target === e.currentTarget) setPro(e.currentTarget.open);
            }}
          >
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <Gauge className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">Pre náročných: porovnanie modelov</span>
                <span className="block text-xs text-muted-foreground">
                  Graf a hodnoty jednotlivých modelov
                  {country === "SK" ? ", prehľadová mapa Slovenska" : ""}
                </span>
              </span>
              <ChevronDown
                className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open/pro:rotate-180"
                aria-hidden
              />
            </summary>
            {pro ? (
              <div className="space-y-6 border-t border-border/60 p-3 sm:p-4">
                <section className="min-w-0">
                  <ClientOnly
                    fallback={
                      <div className="h-96 animate-pulse rounded-xl border border-border bg-card/40" />
                    }
                  >
                    <Suspense
                      fallback={
                        <div className="h-96 animate-pulse rounded-xl border border-border bg-card/40" />
                      }
                    >
                      <ModelCompareChart okres={okres} country={country} />
                    </Suspense>
                  </ClientOnly>
                </section>

                <section>
                  <h2 className="mb-3 text-lg font-semibold">Porovnanie modelov</h2>
                  {/* mobil: jeden deň, modely pod sebou */}
                  <div className="sm:hidden">
                    <div className="mb-2 flex items-center justify-between gap-2" aria-label="Deň">
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-9 w-9"
                        aria-label="Predchádzajúci deň"
                        disabled={modelDay === 0}
                        onClick={() => setModelDay((i) => Math.max(0, i - 1))}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <span className="text-sm font-semibold" aria-live="polite">
                        {dayLabel(data.dates[modelDay]!, modelDay)}
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          {modelDay + 1}/{data.dates.length}
                        </span>
                      </span>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-9 w-9"
                        aria-label="Nasledujúci deň"
                        disabled={modelDay >= data.dates.length - 1}
                        onClick={() => setModelDay((i) => Math.min(data.dates.length - 1, i + 1))}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                    <ul className="divide-y divide-border/60 rounded-xl border border-border bg-card/60">
                      {data.models
                        .map((m) => ({ m, d: m.days[modelDay] }))
                        .filter(({ d }) => d && d.tempMax != null)
                        .map(({ m, d }) => {
                          const storm = stormLabel(d!.stormChance);
                          const details = join(
                            d!.precipSum != null && d!.precipSum >= 0.1
                              ? `${val(d!.precipSum, "mm", 1)}${d!.precipType && d!.precipSum >= 0.5 ? ` ${d!.precipType}` : ""}`
                              : null,
                            d!.snowSum != null && d!.snowSum >= 0.5
                              ? `sneh ${val(d!.snowSum, "cm", 1)}`
                              : null,
                            d!.gustMax != null ? `nárazy ${val(d!.gustMax, "km/h")}` : null,
                            storm && (d!.stormChance ?? 0) >= 10 ? `búrky ${storm.text}` : null,
                          );
                          return (
                            <li key={m.id} className="flex items-start gap-3 px-3 py-2.5">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium">{m.label}</p>
                                {details ? (
                                  <p className="text-xs text-muted-foreground">{details}</p>
                                ) : null}
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5 text-sm font-semibold">
                                <DayIcon code={d!.weatherCode} className="h-4 w-4" />
                                {val(d!.tempMax, "°")}
                                {d!.tempMin != null ? (
                                  <span className="text-muted-foreground">
                                    / {val(d!.tempMin, "°")}
                                  </span>
                                ) : null}
                              </div>
                            </li>
                          );
                        })}
                    </ul>
                  </div>
                  <div className="hidden overflow-x-auto rounded-xl border border-border bg-card/60 sm:block">
                    <table className="w-full min-w-[1100px] text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                          <th className="sticky left-0 z-10 bg-card px-4 py-3">Model</th>
                          {data.dates.map((d, i) => (
                            <th key={d} className="px-3 py-3">
                              {dayLabel(d, i)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.models.map((m) => (
                          <tr key={m.id} className="border-b border-border/60 last:border-0">
                            <th
                              scope="row"
                              className="sticky left-0 z-10 bg-card px-4 py-3 text-left font-medium"
                            >
                              {m.label}
                            </th>
                            {data.dates.map((date, i) => {
                              const d = m.days[i];
                              if (!d || d.tempMax == null)
                                return (
                                  <td
                                    key={date}
                                    className="px-3 py-3"
                                    aria-label="bez predpovede"
                                  />
                                );
                              const storm = stormLabel(d.stormChance);
                              const precip = join(
                                val(d.precipProb, "%"),
                                d.precipSum != null && d.precipSum >= 0.1
                                  ? val(d.precipSum, "mm", 1)
                                  : null,
                              );
                              const wind = join(
                                val(d.windMax, "km/h"),
                                d.gustMax != null ? `nárazy ${val(d.gustMax, "km/h")}` : null,
                              );
                              return (
                                <td key={date} className="px-3 py-3 align-top">
                                  <div className="flex items-center gap-1.5 font-semibold">
                                    <DayIcon code={d.weatherCode} className="h-4 w-4" />
                                    {val(d.tempMax, "°C")}
                                    {d.tempMin != null ? (
                                      <span className="text-muted-foreground">
                                        / {val(d.tempMin, "°C")}
                                      </span>
                                    ) : null}
                                  </div>
                                  {precip ? (
                                    <div className="text-xs text-muted-foreground">
                                      zrážky {precip}
                                      {d.precipType && (d.precipSum ?? 0) >= 0.5
                                        ? ` · ${d.precipType}`
                                        : ""}
                                    </div>
                                  ) : null}
                                  {d.snowSum != null && d.snowSum >= 0.5 ? (
                                    <div className="text-xs text-sky-300">
                                      sneh {val(d.snowSum, "cm", d.snowSum < 10 ? 1 : 0)}
                                    </div>
                                  ) : null}
                                  {storm ? (
                                    <div className={`text-xs ${storm.className}`}>
                                      búrky {storm.text}
                                    </div>
                                  ) : null}
                                  {wind ? (
                                    <div className="text-xs text-muted-foreground">
                                      vietor {wind}
                                    </div>
                                  ) : null}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Zdroj dát: Open-Meteo (ICON/DWD, ICON-D2, ECMWF IFS, GFS/NOAA, ARPEGE, UKMO,
                    HARMONIE)
                    {data.models.some((m) => m.id === "icon-eu")
                      ? ", ICON-EU © DWD (CC BY 4.0)"
                      : ""}
                    {data.models.some((m) => m.id === "aladin")
                      ? ", ALADIN © ČHMÚ (CC BY 4.0)"
                      : ""}
                    .{country === "SK" ? " Predpoveď platí pre okresné mesto." : ""} Krátkodobé
                    modely (ICON-D2, HARMONIE, ALADIN) pokrývajú len prvé 2–3 dni, ICON-EU 5 dní.
                    Sneh je odhad z modelu (cm nového snehu), šanca na búrky je odhad z modelovej
                    energie CAPE a zrážok. Ide o výstupy modelov bez úpravy meteorológom
                    {data.models.some((m) => m.id === "icon-eu")
                      ? "; len denné maximá ICON-EU skúšobne zvyšujeme o 1 až 2 °C podľa oblačnosti"
                      : ""}
                    . Aktualizované{" "}
                    {new Date(data.updatedAt).toLocaleString("sk-SK", {
                      timeZone: "Europe/Bratislava",
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                    .
                  </p>
                </section>
                {overviewMap}
              </div>
            ) : null}
          </details>

          <p className="text-xs text-muted-foreground">
            Hodnoty môžu byť nepresné, najmä v horách a pri búrkach. Nejde o oficiálnu predpoveď;
            pri nebezpečných javoch sleduj upozornenia SHMÚ.
          </p>
        </>
      )}
    </div>
  );
}
