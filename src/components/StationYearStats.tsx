import { Suspense, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import StationClimateImageExport from "@/components/StationClimateImageExport";
import { lazyRetry } from "@/lib/lazy-retry";
import { okresToSlug } from "@/lib/okres-slug";
import {
  aggregate,
  type ClimateDay,
  type ClimateMetric,
  compare,
  countDays,
  DAY_COUNTS,
  extremeDay,
  longestDry,
  monthValues,
  pairDays,
} from "@/lib/station-climate";
import {
  CHARTS,
  type ClimateSeries,
  COLOR_A,
  COLOR_B,
  fmt,
  MONTHS,
  shortDate,
} from "@/lib/station-climate-view";

const StationYearChart = lazyRetry(() => import("@/components/StationYearChart"));
const CARD = "rounded-xl border border-border/60 bg-card/50 p-4";

function Card({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className={CARD}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{note}</div>
    </div>
  );
}

const isWholeYear = (until: string) => until === "12-31";

/** Veta o rozdiele, napr. „o 0,8 °C teplejšie ako 2025 (do 30. 9.)“. */
export function differenceText(
  key: ClimateMetric,
  c: { until: string; a: number; b: number },
  other: string,
): string {
  const period = isWholeYear(c.until) ? "" : ` (do ${shortDate(c.until)})`;
  const [digits, unit] = key === "precip" ? [0, "mm"] : key === "sun" ? [0, "h"] : [1, "°C"];
  const diff = c.a - c.b;
  if (Number(Math.abs(diff).toFixed(digits)) === 0) return `rovnako ako ${other}${period}`;
  const word =
    key === "precip" || key === "sun"
      ? diff > 0
        ? "viac"
        : "menej"
      : diff > 0
        ? "teplejšie"
        : "chladnejšie";
  return `o ${fmt(Math.abs(diff), digits)} ${unit} ${word} ako ${other}${period}`;
}

/** Rok jednej stanice, prípadne porovnaný s minulým rokom alebo s inou stanicou. */
export default function StationYearStats({
  name,
  a,
  b,
  last,
  official,
}: {
  name: string;
  a: ClimateSeries;
  b: ClimateSeries | null;
  /** posledný uzavretý deň */
  last: string;
  official: string;
}) {
  const [field, setField] = useState<ClimateMetric>("precip");

  const main = (key: ClimateMetric, label: string, digits: number, unit: string) => {
    const c = b ? compare(a.days, b.days, key) : null;
    const alone = pairDays(a.days, a.days, key);
    const value = c?.a ?? (alone ? aggregate(alone.a, key) : null);
    if (value == null) return null;
    const note =
      c && b
        ? differenceText(key, c, b.label)
        : alone && !isWholeYear(alone.until)
          ? `do ${shortDate(alone.until)}`
          : "celý rok";
    return { label, value: `${fmt(value, digits)} ${unit}`, note };
  };
  const cards = [
    main("tavg", "Priemerná teplota", 1, "°C"),
    main("precip", "Zrážky spolu", 0, "mm"),
    main("sun", "Slnečný svit", 0, "h"),
  ].filter((c) => c != null);

  const extreme = (
    label: string,
    unit: string,
    pick: (days: ClimateDay[]) => { day: string; value: number } | null,
    digits = 1,
  ) => {
    const x = pick(a.days);
    if (!x) return null;
    const y = b ? pick(b.days) : null;
    return {
      label,
      value: `${fmt(x.value, digits)} ${unit}`,
      note:
        shortDate(x.day) +
        (y && b ? ` · ${b.label}: ${fmt(y.value, digits)} ${unit} (${shortDate(y.day)})` : ""),
    };
  };
  const dry = longestDry(a.days);
  const extremes = [
    extreme("Najvyššia teplota", "°C", (d) => extremeDay(d, "tmax")),
    extreme("Najnižšia teplota", "°C", (d) => extremeDay(d, "tmin", true)),
    extreme("Najviac zrážok za deň", "mm", (d) => extremeDay(d, "precip")),
    dry && dry.days >= 5
      ? {
          label: "Najdlhšie bez poriadneho dažďa",
          value: `${dry.days} dní`,
          note: `${shortDate(dry.from)} – ${shortDate(dry.to)}, každý deň menej ako 1 mm`,
        }
      : null,
    extreme("Najvyšší sneh", "cm", (d) => extremeDay(d, "snow"), 0),
  ].filter((c) => c != null);

  const months = CHARTS.map((spec) => ({
    spec,
    a: monthValues(a.days, a.year, spec.key, last),
    b: b ? monthValues(b.days, b.year, spec.key, last) : null,
  })).filter((m) => m.a.some((v) => v != null));
  const chart = months.find((m) => m.spec.key === field) ?? months[0];

  const counts = DAY_COUNTS.map((c) => {
    const pair = b ? pairDays(a.days, b.days, c.key) : pairDays(a.days, a.days, c.key);
    return pair
      ? { ...c, until: pair.until, a: countDays(pair.a, c), b: b ? countDays(pair.b, c) : null }
      : null;
  }).filter((c) => c != null);
  const partial = counts.some((c) => !isWholeYear(c.until));

  const title = b
    ? a.year === b.year
      ? `${a.label} a ${b.label} ${a.year}`
      : `${name}: ${a.label} a ${b.label}`
    : `${name} ${a.year}`;

  return (
    <div className="mt-6 space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map((c) => (
          <Card key={c.label} {...c} />
        ))}
      </div>

      {chart ? (
        <section className={CARD}>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Čo zobraziť v grafe">
            {months.map((m) => (
              <Button
                key={m.spec.key}
                size="sm"
                variant={m === chart ? "default" : "outline"}
                aria-pressed={m === chart}
                onClick={() => setField(m.spec.key)}
              >
                {m.spec.label}
              </Button>
            ))}
          </div>
          <h2 className="mt-4 text-sm font-semibold">
            {chart.spec.title} ({chart.spec.unit})
          </h2>
          <ul className="mb-2 mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <li className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm" style={{ background: COLOR_A }} aria-hidden />
              {a.label}
            </li>
            {b ? (
              <li className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm" style={{ background: COLOR_B }} aria-hidden />
                {b.label}
              </li>
            ) : null}
          </ul>
          <ClientOnly fallback={<div className="h-64 sm:h-80" />}>
            <Suspense fallback={<div className="h-64 animate-pulse rounded-lg sm:h-80" />}>
              <StationYearChart
                spec={chart.spec}
                a={chart.a}
                b={chart.b}
                labelA={a.label}
                labelB={b?.label ?? null}
              />
            </Suspense>
          </ClientOnly>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            <details className="min-w-0 text-sm">
              <summary className="cursor-pointer py-1.5 text-primary">Čísla po mesiacoch</summary>
              <table className="mt-2 tabular-nums">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th className="py-1 pr-6 text-left font-normal">Mesiac</th>
                    <th className="pr-6 text-right font-normal">{a.label}</th>
                    {b ? <th className="text-right font-normal">{b.label}</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {MONTHS.map((m, i) => (
                    <tr key={m} className="border-t border-border/50">
                      <td className="py-1 pr-6">{m}</td>
                      {[chart.a, ...(chart.b ? [chart.b] : [])].map((list, j) => (
                        <td key={j} className={`text-right ${j === 0 && b ? "pr-6" : ""}`}>
                          {list[i] == null ? "–" : fmt(list[i]!, chart.spec.digits)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
            <StationClimateImageExport
              filename={`sws-${okresToSlug(name)}-${a.year}-${chart.spec.key}.png`}
              input={{
                title,
                spec: chart.spec,
                a: chart.a,
                b: chart.b,
                labelA: a.label,
                labelB: b?.label ?? null,
                facts: cards,
              }}
            />
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {extremes.map((c) => (
          <Card key={c.label} {...c} />
        ))}
      </div>

      <section className={CARD}>
        <h2 className="text-sm font-semibold">Koľko bolo dní</h2>
        <table className="mt-2 w-full text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="py-1 text-left font-normal">Druh dňa</th>
              <th className="px-2 text-right font-normal">{a.label}</th>
              {b ? <th className="text-right font-normal">{b.label}</th> : null}
            </tr>
          </thead>
          <tbody>
            {counts.map((c) => (
              <tr key={c.id} className="border-t border-border/50">
                <td className="py-2">
                  {c.label}
                  <span className="block text-xs text-muted-foreground">
                    {c.hint}
                    {isWholeYear(c.until) ? "" : `, do ${shortDate(c.until)}`}
                  </span>
                </td>
                <td className="px-2 text-right text-base font-semibold">{c.a}</td>
                {b ? <td className="text-right text-base">{c.b}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
        {b && partial ? (
          <p className="mt-2 text-xs text-muted-foreground">
            V oboch stĺpcoch rátame len rovnakú časť roka, aby bolo porovnanie férové.
          </p>
        ) : null}
      </section>

      <p className="text-xs text-muted-foreground">
        {official >= `${a.year}-12-31`
          ? "Údaje: SHMÚ."
          : `Údaje: SHMÚ, overené do ${shortDate(official)} ${official.slice(0, 4)}. Novšie teploty sú predbežné z nášho zberu, zrážky a slnečný svit doplníme, keď ich SHMÚ zverejní, zvyčajne po dvoch až troch mesiacoch.`}
      </p>
    </div>
  );
}
