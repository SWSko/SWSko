import { TrophyIcon } from "lucide-react";
import ForecastEvalTrend from "@/components/admin/ForecastEvalTrend";
import ModelName from "@/components/admin/ModelName";
import { Card, Dot } from "@/components/admin/StatsBits";
import {
  METRICS,
  num,
  shortLabel,
  signed,
  type Metric,
} from "@/components/admin/forecast-eval-bits";
import {
  ERROR_LIMITS,
  MEAN_MODEL,
  modelLabel,
  type ErrorCounts,
  type ForecastEval,
  type ModelSummary,
  type WeatherErrors,
} from "@/lib/forecast-eval";

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** Delené pruhy na 100 %; čísla sú vypísané, aby význam nestál len na farbe. */
function ShareBars({
  segments,
  rows,
}: {
  segments: Array<{ label: string; color: string }>;
  rows: Array<{ model: string; counts: number[] }>;
}) {
  return (
    <>
      <ul className="space-y-2">
        {rows.map(({ model, counts }) => {
          const total = sum(counts);
          return (
            <li
              key={model}
              className="grid grid-cols-[6.25rem_minmax(0,1fr)] items-center gap-x-3 text-sm"
            >
              <span className="truncate">
                <ModelName id={model} short />
              </span>
              <span className="flex gap-0.5">
                {counts.map((n, i) => {
                  const share = total ? (100 * n) / total : 0;
                  const { label, color } = segments[i]!;
                  return n === 0 ? null : (
                    <span
                      key={label}
                      title={`${modelLabel(model)} – ${label}: ${num(share, 0)} % (${n} z ${total})`}
                      className="min-w-0 basis-0"
                      style={{ flexGrow: n }}
                    >
                      <span className="block h-3 rounded-sm" style={{ background: color }} />
                      <span className="block overflow-hidden whitespace-nowrap text-center text-[11px] tabular-nums text-muted-foreground">
                        {share >= 13 ? `${num(share, 0)} %` : "\u00a0"}
                      </span>
                    </span>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {segments.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <Dot color={s.color} /> {s.label}
          </span>
        ))}
      </p>
    </>
  );
}

function RainBars({ models }: { models: ModelSummary[] }) {
  const rows = models
    .map((m) => ({ model: m.model, counts: [m.rain.hit, m.rain.falseAlarm, m.rain.missed] }))
    .filter((r) => sum(r.counts) > 0);
  return (
    <Card title="Dážď: trafil, zmeškal alebo planý poplach?">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">V tomto období nepršalo.</p>
      ) : (
        <>
          <ShareBars
            rows={rows}
            segments={[
              { label: "trafený dážď", color: "var(--eval-hit)" },
              { label: "planý poplach", color: "var(--eval-false)" },
              { label: "zmeškaný dážď", color: "var(--eval-missed)" },
            ]}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Len dni, keď na stanici pršalo alebo model dážď predpovedal (aspoň 0,5 mm).
          </p>
        </>
      )}
    </Card>
  );
}

function ErrorShares({ errors, metric }: { errors: ErrorCounts[]; metric: Metric }) {
  const precip = metric === "precip";
  const limits = ERROR_LIMITS[precip ? "precip" : "temp"];
  const unit = precip ? "mm" : "°C";
  const rows = errors
    .map((e) => ({
      model: e.model,
      counts: metric === "score" ? e.tmax.map((n, i) => n + e.tmin[i]!) : e[metric],
    }))
    .filter((r) => sum(r.counts) > 0);
  const what = {
    score: "teplota (max. aj min.)",
    tmax: "max. teplota",
    tmin: "min. teplota",
    precip: "úhrn v daždivých dňoch",
  }[metric];
  const shade = (pct: number) => `color-mix(in oklab, var(--eval-warm) ${pct}%, var(--card))`;
  return (
    <Card title={`Ako často sa model trafí – ${what}`}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">V tomto období niet čo porovnať.</p>
      ) : (
        <ShareBars
          rows={rows}
          segments={[
            { label: `chyba do ${limits[0]} ${unit}`, color: shade(22) },
            { label: `do ${limits[1]} ${unit}`, color: shade(48) },
            { label: `do ${limits[2]} ${unit}`, color: shade(74) },
            { label: `nad ${limits[2]} ${unit}`, color: shade(100) },
          ]}
        />
      )}
    </Card>
  );
}

function BiasBar({ value, max }: { value: number | null; max: number }) {
  return (
    <span className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-2">
      <span className="relative block h-3">
        <span className="absolute -inset-y-1 left-1/2 w-px bg-border" />
        {value != null && value !== 0 && (
          <span
            className={`absolute inset-y-0 ${value > 0 ? "left-1/2 rounded-r" : "right-1/2 rounded-l"}`}
            style={{
              width: `${(Math.abs(value) / max) * 50}%`,
              background: value > 0 ? "var(--eval-warm)" : "var(--eval-cold)",
            }}
          />
        )}
      </span>
      <span className="text-right text-xs tabular-nums">{value == null ? "–" : signed(value)}</span>
    </span>
  );
}

function BiasChart({ models }: { models: ModelSummary[] }) {
  const max = Math.max(
    1,
    ...models.flatMap((m) => [m.tmaxBias, m.tminBias].map((v) => Math.abs(v ?? 0))),
  );
  const cols =
    "grid grid-cols-[minmax(0,6.25rem)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_minmax(0,1fr)]";
  return (
    <div>
      <div className={`${cols} mb-1 text-xs text-muted-foreground`}>
        <span />
        <span className="pr-12 text-center">Max. teplota</span>
        <span className="pr-12 text-center">Min. teplota</span>
      </div>
      <ul>
        {models.map((m) => (
          <li key={m.model} className={`${cols} py-1.5 text-sm`}>
            <span className="truncate">
              <ModelName id={m.model} short />
            </span>
            <BiasBar value={m.tmaxBias} max={max} />
            <BiasBar value={m.tminBias} max={max} />
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Dot color="var(--eval-cold)" /> predpovedá chladnejšie
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Dot color="var(--eval-warm)" /> predpovedá teplejšie
        </span>
        <span>hodnoty v °C</span>
      </p>
    </div>
  );
}

/** Pod týmto počtom dní je výsledok skôr náhoda, riadok sa stlmí. */
const FEW_DAYS = 5;

function WeatherTable({ weather, models }: { weather: WeatherErrors[]; models: string[] }) {
  if (!weather.length) return null;
  const all = weather.flatMap((w) =>
    w.models.flatMap((m) => (m.mae == null || !models.includes(m.model) ? [] : [m.mae])),
  );
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  const surface = "bg-[color-mix(in_oklab,var(--card)_40%,var(--background))]";
  return (
    <Card title="Kedy sa modely mýlia – chyba teploty v °C">
      <div className="relative overflow-x-auto">
        <table className="w-full border-separate border-spacing-0.5 text-xs">
          <thead>
            <tr className="text-muted-foreground">
              <th scope="col" className={`sticky left-0 z-10 p-1 text-left font-medium ${surface}`}>
                Počasie
              </th>
              {models.map((id) => (
                <th key={id} scope="col" className="p-1 text-center font-medium">
                  <ModelName id={id} short />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weather.map((w) => {
              const row = new Map(
                w.models.filter((m) => models.includes(m.model)).map((m) => [m.model, m.mae]),
              );
              const best = Math.min(...[...row.values()].filter((v): v is number => v != null));
              const few = w.days < FEW_DAYS;
              return (
                <tr key={w.id}>
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 p-1 pr-2 text-left font-medium ${surface}`}
                  >
                    {w.label}
                    <span className="block font-normal text-muted-foreground">
                      dní: {w.days}
                      {few ? " – zatiaľ málo" : ""}
                    </span>
                  </th>
                  {models.map((id) => {
                    const v = row.get(id);
                    const t = v == null || hi === lo ? 0 : (v - lo) / (hi - lo);
                    return (
                      <td
                        key={id}
                        className={`rounded p-1 text-center tabular-nums ${few ? "text-muted-foreground" : v != null && v === best ? "font-bold outline outline-2 -outline-offset-2 outline-foreground" : ""}`}
                        style={
                          v == null || few
                            ? undefined
                            : {
                                background: `color-mix(in oklab, var(--eval-warm) ${Math.round(4 + t * 46)}%, var(--card))`,
                              }
                        }
                      >
                        {v == null ? "–" : num(v, 1)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Počasie sa určuje podľa merania na stanici, v jeden deň teda môže byť aj viac druhov.
        Sýtejšia červená = väčšia chyba, rámček = lepší model. Riadky s menej ako {FEW_DAYS} dňami
        sa nefarbia.
      </p>
    </Card>
  );
}

const DUEL: Array<{
  label: string;
  unit: string;
  digits: number;
  higher?: boolean;
  get: (m: ModelSummary) => number | null;
}> = [
  { label: "Známka 0–100", unit: "", digits: 0, higher: true, get: (m) => m.score },
  { label: "Chyba max. teploty", unit: " °C", digits: 1, get: (m) => m.tmaxMae },
  { label: "Chyba min. teploty", unit: " °C", digits: 1, get: (m) => m.tminMae },
  { label: "Trafené prší / neprší", unit: " %", digits: 0, higher: true, get: (m) => m.precipHit },
  { label: "Chyba úhrnu zrážok", unit: " mm", digits: 1, get: (m) => m.precipWetMae },
];

/** Kto je lepší: −1 = prvý, 1 = druhý, 0 = rovnako, null = nedá sa porovnať. */
function better(a: number | null | undefined, b: number | null | undefined, higher = false) {
  if (a == null || b == null) return null;
  return a === b ? 0 : a > b === higher ? -1 : 1;
}

function DuelTable({ a, b }: { a: ModelSummary; b: ModelSummary }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border/60 text-muted-foreground">
          <td />
          {[a, b].map((m) => (
            <th key={m.model} scope="col" className="py-2 pl-2 text-right font-medium">
              <ModelName id={m.model} short />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {DUEL.map(({ label, unit, digits, higher, get }) => {
          const win = better(get(a), get(b), higher);
          return (
            <tr key={label} className="border-b border-border/30 last:border-0">
              <th scope="row" className="py-2 text-left font-normal text-muted-foreground">
                {label}
              </th>
              {[a, b].map((m, i) => {
                const v = get(m);
                const won = win === (i === 0 ? -1 : 1);
                return (
                  <td
                    key={m.model}
                    className={`whitespace-nowrap py-2 pl-2 text-right tabular-nums ${won ? "font-bold" : ""}`}
                  >
                    {won && (
                      <TrophyIcon
                        role="img"
                        aria-label="lepší"
                        className="mr-1.5 inline h-3.5 w-3.5 align-[-2px]"
                      />
                    )}
                    {v == null ? "–" : `${num(v, digits)}${unit}`}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const daysText = (n: number) => `${n} ${n === 1 ? "deň" : n > 1 && n < 5 ? "dni" : "dní"}`;

function DaysWon({
  byDay,
  metric,
  a,
  b,
  colors,
}: {
  byDay: ForecastEval["byDay"];
  metric: Metric;
  a: string;
  b: string;
  colors: Record<string, string>;
}) {
  const { get } = METRICS[metric];
  const results = byDay.map(({ models }) => {
    const [x, y] = [a, b].map((id) => models.find((m) => m.model === id));
    return x && y ? better(get(x), get(y), metric === "score") : null;
  });
  const count = (r: number) => results.filter((v) => v === r).length;
  const parts = [
    { label: shortLabel(a), n: count(-1), color: colors[a]! },
    { label: "nerozhodne", n: count(0), color: "var(--muted-foreground)" },
    { label: shortLabel(b), n: count(1), color: colors[b]! },
  ];
  if (parts.every((p) => p.n === 0)) return null;
  return (
    <div className="mt-4">
      <h3 className="text-sm font-semibold">
        Koľko dní bol ktorý lepší – {METRICS[metric].label.toLowerCase()}
      </h3>
      <div className="mt-2 flex gap-0.5" aria-hidden="true">
        {parts.map((p) =>
          p.n ? (
            <span
              key={p.label}
              className="h-4 basis-0 rounded-sm"
              style={{ flexGrow: p.n, background: p.color }}
            />
          ) : null,
        )}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {parts.map((p) => (
          <span key={p.label} className="inline-flex items-center gap-1.5">
            <Dot color={p.color} /> {p.label}: {daysText(p.n)}
          </span>
        ))}
      </p>
    </div>
  );
}

/** Priame porovnanie dvoch modelov. */
export default function ForecastEvalCompare({
  data,
  metric,
  pair: [a, b],
  onPair,
}: {
  data: ForecastEval;
  metric: Metric;
  pair: [string, string];
  onPair: (pair: [string, string]) => void;
}) {
  const [sumA, sumB] = [a, b].map((id) => data.overall.find((m) => m.model === id));
  if (!sumA || !sumB)
    return (
      <p className="mt-4 text-sm text-muted-foreground">Na porovnanie treba aspoň dva modely.</p>
    );
  const pair = [sumA, sumB];
  // Priemer SWS je vždy fialový; druhý model oranžový, dva bežné modely modrá a oranžová
  const colors: Record<string, string> = {
    [a]:
      a === MEAN_MODEL ? "var(--eval-mean)" : `var(--eval-${b === MEAN_MODEL ? "pick" : "cold"})`,
    [b]: b === MEAN_MODEL ? "var(--eval-mean)" : "var(--eval-pick)",
  };
  const select = (label: string, value: string, set: (id: string) => void) => (
    <span className="flex min-w-0 items-center gap-2">
      <Dot color={colors[value]!} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
        className="min-w-0 rounded-lg border border-border/60 bg-background px-2 py-1.5 text-sm font-medium text-foreground"
      >
        {data.overall.map(({ model }) => (
          <option key={model} value={model}>
            {shortLabel(model)}
          </option>
        ))}
      </select>
    </span>
  );
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {select("Prvý model", a, (id) => onPair(id === b ? [b, a] : [id, b]))}
        <span className="text-sm text-muted-foreground">proti</span>
        {select("Druhý model", b, (id) => onPair(id === a ? [b, a] : [a, id]))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Kto je presnejší">
          <DuelTable a={sumA} b={sumB} />
          <DaysWon byDay={data.byDay} metric={metric} a={a} b={b} colors={colors} />
        </Card>
        <Card title={`Vývoj po dňoch – ${METRICS[metric].title.toLowerCase()}`}>
          <ForecastEvalTrend byDay={data.byDay} models={[a, b]} metric={metric} colors={colors} />
        </Card>
        <RainBars models={pair} />
        <ErrorShares
          errors={[a, b].flatMap((id) => data.errors.filter((e) => e.model === id))}
          metric={metric}
        />
        <Card title="Predpovedá model teplejšie alebo chladnejšie?">
          <BiasChart models={pair} />
        </Card>
        <WeatherTable weather={data.weather} models={[a, b]} />
      </div>
    </>
  );
}
