import { useState } from "react";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { TargetIcon, TrophyIcon } from "lucide-react";
import { Card, Kpi, StatsPage, Toggle } from "@/components/admin/StatsBits";
import ForecastEvalCharts from "@/components/admin/ForecastEvalCharts";
import ModelName from "@/components/admin/ModelName";
import { COLORS, shortLabel } from "@/components/admin/forecast-eval-bits";
import { getForecastEval } from "@/lib/stats.functions";
import {
  DETAIL_KEYS,
  EVAL_STATIONS,
  MEAN_MODEL,
  bratislavaDay,
  type DayDetail,
  type DayValues,
  type DetailKey,
  type ModelSummary,
} from "@/lib/forecast-eval";

export const Route = createFileRoute("/_authenticated/admin/vyhodnotenie-predpovedi")({
  validateSearch: (search: Record<string, unknown>): { zobrazit?: "grafy" } =>
    search["zobrazit"] === "grafy" ? { zobrazit: "grafy" } : {},
  component: ForecastEvalPage,
  head: () => ({
    meta: [
      { title: "Vyhodnotenie predpovedí | Administrácia" },
      {
        name: "description",
        content: "Ktorý model predpovedal najpresnejšie podľa meraní staníc SHMÚ.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type Period = "7" | "30" | "90";

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    timeZone: "UTC",
  });
const dec = (v: number | null, unit: string) =>
  v == null
    ? "–"
    : `${v.toLocaleString("sk-SK", { minimumFractionDigits: unit === "km/h" || unit === "%" ? 0 : 1 })} ${unit}`;
const bias = (v: number | null) =>
  v == null
    ? ""
    : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("sk-SK", { minimumFractionDigits: 1 })}`;

function scoreColor(score: number | null): string {
  if (score == null) return "var(--muted-foreground)";
  return score >= 80 ? "#22c55e" : score >= 60 ? "#f59e0b" : "#ef4444";
}

function ModelTable({ models }: { models: ModelSummary[] }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-border/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-medium">
              Model
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              Známka
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              Max. teplota
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              Min. teplota
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              Zrážky áno/nie
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              Heidke
            </th>
            <th scope="col" className="px-2 py-2 text-right font-medium">
              Chyba úhrnu
            </th>
            <th scope="col" className="py-2 pl-2 text-right font-medium">
              Porovnaní
            </th>
          </tr>
        </thead>
        <tbody>
          {models.map((m, i) => (
            <tr key={m.model} className="border-b border-border/30 last:border-0">
              <th scope="row" className="py-2 pr-3 text-left font-medium">
                <span className="mr-2 inline-block w-5 text-right tabular-nums text-muted-foreground">
                  {i + 1}.
                </span>
                <ModelName id={m.model} />
              </th>
              <td
                className="px-2 py-2 text-right font-bold tabular-nums"
                style={{ color: scoreColor(m.score) }}
              >
                {m.score ?? "–"}
              </td>
              <td className="px-2 py-2 text-right tabular-nums">
                {dec(m.tmaxMae, "°C")}
                {m.tmaxBias != null && (
                  <span className="ml-1 text-xs text-muted-foreground">({bias(m.tmaxBias)})</span>
                )}
              </td>
              <td className="px-2 py-2 text-right tabular-nums">
                {dec(m.tminMae, "°C")}
                {m.tminBias != null && (
                  <span className="ml-1 text-xs text-muted-foreground">({bias(m.tminBias)})</span>
                )}
              </td>
              <td className="px-2 py-2 text-right tabular-nums">{dec(m.precipHit, "%")}</td>
              <td className="px-2 py-2 text-right tabular-nums">
                {m.precipHss == null
                  ? "–"
                  : m.precipHss.toLocaleString("sk-SK", { minimumFractionDigits: 2 })}
              </td>
              <td className="px-2 py-2 text-right tabular-nums">{dec(m.precipWetMae, "mm")}</td>
              <td className="py-2 pl-2 text-right tabular-nums text-muted-foreground">{m.cases}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const DETAIL: Record<DetailKey, { label: string; unit: string }> = {
  tmax: { label: "Max. teplota", unit: "°C" },
  tmin: { label: "Min. teplota", unit: "°C" },
  precip: { label: "Zrážky", unit: "mm" },
  gust: { label: "Náraz vetra", unit: "km/h" },
};

function diffText(key: DetailKey, forecast: number | null, observed: number | null): string {
  if (forecast == null || observed == null) return "";
  const d = forecast - observed;
  const digits = key === "gust" ? 0 : 1;
  const abs = Math.abs(d).toLocaleString("sk-SK", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${d > 0 ? "+" : d < 0 ? "−" : ""}${abs}`;
}

function observedLine(o: DayValues): string {
  return DETAIL_KEYS.map(
    (k) => `${DETAIL[k].label.toLowerCase()} ${dec(o[k], DETAIL[k].unit)}`,
  ).join(" · ");
}

function DayDetailCard({ detail }: { detail: DayDetail }) {
  const yesterday = detail.date === bratislavaDay(new Date(), -1);
  const missing = DETAIL_KEYS.filter((k) => detail.stations.every((s) => s.observed[k] == null));
  return (
    <Card
      title={`${yesterday ? "Včerajšok podrobne" : "Posledný vyhodnotený deň podrobne"} – ${dayLabel(detail.date)}`}
      className="mt-6"
    >
      {missing.length > 0 && (
        <p className="mb-3 text-sm text-muted-foreground">
          Za tento deň zatiaľ chýba meranie:{" "}
          {missing.map((k) => DETAIL[k].label.toLowerCase()).join(", ")}.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        {DETAIL_KEYS.map((k) => {
          const w = detail.winners[k];
          return (
            <Kpi
              key={k}
              label={`Najpresnejší: ${DETAIL[k].label.toLowerCase()}`}
              small
              value={w ? shortLabel(w.model) : "–"}
              {...(w ? { hint: `chyba ${dec(w.mae, DETAIL[k].unit)} · ${w.cases} staníc` } : {})}
            />
          );
        })}
      </div>

      <h3 className="mt-5 text-sm font-semibold">Najväčšie omyly dňa</h3>
      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
        {DETAIL_KEYS.flatMap((k) => {
          const m = detail.misses[k];
          return m
            ? [
                <li key={k}>
                  <span className="font-medium text-foreground">{DETAIL[k].label}:</span>{" "}
                  <ModelName id={m.model} />, {m.name} – predpoveď {dec(m.forecast, DETAIL[k].unit)}
                  , namerané {dec(m.observed, DETAIL[k].unit)} (
                  {diffText(k, m.forecast, m.observed)})
                </li>,
              ]
            : [];
        })}
      </ul>

      <h3 className="mt-5 text-sm font-semibold">Stanica po stanici</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Číslo v zátvorke je rozdiel predpovede oproti meraniu; plus znamená, že model dal viac.
      </p>
      <ul className="mt-2 divide-y divide-border/40">
        {detail.stations.map((s) => (
          <li key={s.stationId} className="py-2">
            <details>
              <summary className="cursor-pointer list-none text-sm">
                <span className="block font-medium">{s.name}</span>
                <span className="block text-xs text-muted-foreground">
                  Namerané: {observedLine(s.observed)}
                </span>
              </summary>
              <div className="relative mt-2 overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="border-b border-border/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Model
                      </th>
                      {DETAIL_KEYS.map((k) => (
                        <th key={k} scope="col" className="px-2 py-2 text-right font-medium">
                          {DETAIL[k].label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {s.models.map((m) => (
                      <tr key={m.model} className="border-b border-border/30 last:border-0">
                        <th scope="row" className="py-2 pr-3 text-left font-medium">
                          <ModelName id={m.model} />
                        </th>
                        {DETAIL_KEYS.map((k) => {
                          const d = diffText(k, m.forecast[k], s.observed[k]);
                          return (
                            <td key={k} className="px-2 py-2 text-right tabular-nums">
                              {dec(m.forecast[k], DETAIL[k].unit)}
                              {d && (
                                <span className="ml-1 text-xs text-muted-foreground">({d})</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ForecastEvalPage() {
  const [period, setPeriod] = useState<Period>("30");
  const fetchEval = useServerFn(getForecastEval);
  const { data, isLoading, error } = useQuery({
    queryKey: ["forecast-eval", period],
    queryFn: () => fetchEval({ data: { days: Number(period) } }),
    staleTime: 5 * 60_000,
  });
  const best = data?.overall[0];
  const charts = useSearch({ strict: false }).zobrazit === "grafy";
  const navigate = useNavigate();

  return (
    <StatsPage
      icon={TargetIcon}
      title="Vyhodnotenie predpovedí"
      desc="Ktorý model trafil počasie najpresnejšie – predpoveď uložená o 23:00 na ďalší deň oproti meraniam staníc SHMÚ."
      loading={isLoading}
      error={!!error}
    >
      <div className={COLORS}>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <Toggle<"prehlad" | "grafy">
            label="Zobrazenie"
            value={charts ? "grafy" : "prehlad"}
            onChange={(v) =>
              void navigate({
                to: ".",
                search: v === "grafy" ? { zobrazit: "grafy" } : {},
                replace: true,
              })
            }
            options={[
              { value: "prehlad", label: "Prehľad" },
              { value: "grafy", label: "Grafy" },
            ]}
          />
          <Toggle<Period>
            label="Obdobie"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "7", label: "7 dní" },
              { value: "30", label: "30 dní" },
              { value: "90", label: "90 dní" },
            ]}
          />
        </div>

        {data && data.evaluatedDays === 0 && (
          <Card className="mt-6">
            <h2 className="text-base font-semibold">Zatiaľ nie je čo vyhodnotiť</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Predpovede sa ukladajú každý večer o 23:00 na nasledujúci deň a merania staníc sa k
              nim doplnia po jeho skončení. Prvý rebríček sa preto objaví až ráno po prvom celom
              dni.
            </p>
            {data.pendingDays.length > 0 && (
              <p className="mt-2 text-sm">
                Uložená predpoveď čaká na merania: {data.pendingDays.map(dayLabel).join(", ")}.
              </p>
            )}
          </Card>
        )}

        {data && data.evaluatedDays > 0 && charts && <ForecastEvalCharts data={data} />}

        {data && data.evaluatedDays > 0 && !charts && (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Kpi
                label="Najpresnejší model"
                small
                value={best ? shortLabel(best.model) : "–"}
                hint={best?.score != null ? `známka ${best.score} zo 100` : undefined}
              />
              <Kpi label="Vyhodnotené dni" value={data.evaluatedDays} />
              <Kpi
                label="Stanice"
                value={data.byStation.length}
                hint={`z ${EVAL_STATIONS.length} vybraných`}
              />
              <Kpi
                label="Modely"
                value={data.overall.filter((m) => m.model !== MEAN_MODEL).length}
                hint="a Priemer SWS"
              />
            </div>

            {data.since && (
              <p className="mt-4 text-sm text-muted-foreground">
                Porovnáva sa od {Number(data.since.slice(8, 10))}. {Number(data.since.slice(5, 7))}.
                – odvtedy majú uloženú predpoveď všetky modely. Staršie dni sa nepočítajú žiadnemu
                modelu.
              </p>
            )}

            {data.detail && <DayDetailCard detail={data.detail} />}

            <Card title="Rebríček modelov za obdobie" className="mt-6">
              <ModelTable models={data.overall} />
            </Card>

            <Card title="Víťaz po dňoch" className="mt-6">
              <ul className="divide-y divide-border/40">
                {data.byDay.map((d) => {
                  const top = d.models[0];
                  return (
                    <li key={d.date} className="py-2">
                      <details>
                        <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
                          <span className="min-w-0 truncate">
                            <span className="font-semibold capitalize">{dayLabel(d.date)}</span>
                            {top && (
                              <span className="ml-2 inline-flex items-center gap-1 text-muted-foreground">
                                <TrophyIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                <ModelName id={top.model} />
                              </span>
                            )}
                          </span>
                          <span
                            className="shrink-0 font-bold tabular-nums"
                            style={{ color: scoreColor(top?.score ?? null) }}
                          >
                            {top?.score ?? "–"}
                          </span>
                        </summary>
                        <div className="mt-2">
                          <ModelTable models={d.models} />
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card title="Najpresnejší model podľa stanice" className="mt-6">
              <ul className="grid gap-x-8 sm:grid-cols-2">
                {data.byStation.map((s) => {
                  const top = s.models[0];
                  return (
                    <li key={s.stationId} className="border-b border-border/30 py-2">
                      <details>
                        <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{s.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {top ? <ModelName id={top.model} /> : "–"}
                            </span>
                          </span>
                          <span
                            className="shrink-0 font-bold tabular-nums"
                            style={{ color: scoreColor(top?.score ?? null) }}
                          >
                            {top?.score ?? "–"}
                          </span>
                        </summary>
                        <ol className="mt-2 space-y-1 text-xs text-muted-foreground">
                          {s.models.map((m, i) => (
                            <li key={m.model} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                              <span className="truncate">
                                {i + 1}. <ModelName id={m.model} /> · tepl. {dec(m.tmaxMae, "°C")} /{" "}
                                {dec(m.tminMae, "°C")}
                              </span>
                              <span className="tabular-nums">{m.score ?? "–"}</span>
                            </li>
                          ))}
                        </ol>
                      </details>
                    </li>
                  );
                })}
              </ul>
            </Card>

            {data.pendingDays.length > 0 && (
              <p className="mt-4 text-sm text-muted-foreground">
                Na merania ešte čaká: {data.pendingDays.map(dayLabel).join(", ")}.
              </p>
            )}
          </>
        )}

        {!charts && (
          <Card title="Ako sa to počíta" className="mt-6">
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li>
                Každý večer o 23:00 sa pre {EVAL_STATIONS.length} staníc SHMÚ uloží, čo jednotlivé
                modely predpovedajú na zajtrajšok.
              </li>
              <li>
                Po skončení dňa sa doplní namerané maximum a minimum teploty, a úhrn zrážok za celý
                deň.
              </li>
              <li>
                „Priemer SWS“ sa počíta z uložených predpovedí všetkých modelov na danej stanici,
                preto platí aj pre minulé dni. Teplota je priemer, zrážky sú stredná hodnota
                (medián), aby dážď z jediného modelu neznamenal dážď všade.
              </li>
              <li>
                Pri teplote je uvedená priemerná chyba; číslo v zátvorke hovorí, či model predpovedá
                teplejšie (+) alebo chladnejšie (−).
              </li>
              <li>
                „Zrážky áno/nie“ je podiel dní, keď model správne určil, či spadne aspoň 0,5 mm.
              </li>
              <li>
                „Heidke“ hodnotí to isté, ale odpočíta náhodné trafenie: 1 = bezchybne, 0 = nie
                lepšie ako náhoda. Model, ktorý stále hlási sucho, tak nezíska vysoké skóre len
                preto, že väčšinou neprší.
              </li>
              <li>
                „Chyba úhrnu“ je priemerná chyba v mm len v dňoch, keď pršalo alebo model dážď
                predpovedal.
              </li>
              <li>
                Známka 0–100 sa skladá z teploty (60 %) a zrážok (40 %). Chyba teploty 4 °C znamená
                nula bodov. Vietor sa nehodnotí, lebo náraz meria len málo staníc. Zrážky sú z
                polovice Heidke a z polovice chyba úhrnu (10 mm = nula bodov).
              </li>
              <li>
                Známka sa počíta len zo zložiek, ktoré majú všetky modely v danom rebríčku, aby
                model bez údajov o zrážkach nebol zvýhodnený.
              </li>
              <li>
                Rebríčky sa počítajú až odo dňa, keď mali predpoveď všetky modely, aby žiadny nemal
                viac ani menej dní než ostatné.
              </li>
              <li>
                Víťazom dňa v jednej veličine môže byť len model, ktorý ju predpovedal pre najviac
                staníc.
              </li>
            </ul>
          </Card>
        )}
      </div>
    </StatsPage>
  );
}
