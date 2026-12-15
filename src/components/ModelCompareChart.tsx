import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ModelChartImageExport from "@/components/ModelChartImageExport";
import type { CountryCode } from "@/lib/countries";
import { forecastPoint } from "@/lib/district-lookup";
import { fmtC } from "@/lib/format-num";
import {
  CHART_MODELS,
  chartRows,
  currentHourKey,
  fetchModelChart,
  modelReach,
  type ChartRow,
  type ModelChartSource,
} from "@/lib/model-chart.data";

type View = "temp" | "precip" | "both";
const VIEWS: Array<{ id: View; label: string }> = [
  { id: "temp", label: "Teplota" },
  { id: "precip", label: "Zrážky" },
  { id: "both", label: "Oboje" },
];
const DAYS = [2, 3, 5, 7] as const;
const STORE = "sws-model-chart";

const WEEKDAY = ["ne", "po", "ut", "st", "št", "pi", "so"];
const dayShort = (key: string) => {
  const d = new Date(`${key.slice(0, 10)}T12:00:00Z`);
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()}. ${d.getUTCMonth() + 1}.`;
};
const comma = (n: number, digits = 1) => n.toFixed(digits).replace(".", ",");

function loadPrefs(): { models?: string[]; view?: View; days?: number } {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "{}") as ReturnType<typeof loadPrefs>;
  } catch {
    return {};
  }
}

function Chip({
  active,
  color,
  disabled,
  title,
  onClick,
  children,
}: {
  active: boolean;
  color?: string;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? color
            ? "border-foreground/40 bg-foreground/10 text-foreground"
            : "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
      }`}
    >
      {color ? (
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ background: active ? color : "transparent", border: `2px solid ${color}` }}
          aria-hidden
        />
      ) : null}
      {children}
    </button>
  );
}

type TipProps = {
  active?: boolean;
  label?: string;
  payload?: Array<{ payload: ChartRow }>;
  models: typeof CHART_MODELS;
  view: View;
  bucket: number;
};

function Tip({ active, label, payload, models, view, bucket }: TipProps) {
  const row = payload?.[0]?.payload;
  if (!active || !row || !label) return null;
  const items = models
    .map((m) => ({
      m,
      t: row[`t_${m.id}`] as number | null,
      p: row[`p_${m.id}`] as number | null,
    }))
    .filter((x) => (view !== "precip" && x.t != null) || (view !== "temp" && x.p != null));
  if (!items.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold">
        {dayShort(label)} {label.slice(11, 16)}
      </p>
      <table>
        <tbody>
          {items.map(({ m, t, p }) => (
            <tr key={m.id}>
              <td className="pr-2">
                <span
                  className="mr-1.5 inline-block h-2 w-2 rounded-full"
                  style={{ background: m.color }}
                />
                {m.label}
              </td>
              {view !== "precip" ? (
                <td className="pr-2 text-right font-semibold">{t == null ? "–" : fmtC(t)}</td>
              ) : null}
              {view !== "temp" ? (
                <td className="text-right text-muted-foreground">
                  {p == null ? "–" : `${comma(p)} mm`}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      {view !== "temp" ? (
        <p className="mt-1 text-[11px] text-muted-foreground">zrážky za {bucket} h</p>
      ) : null}
    </div>
  );
}

/** Teplota a zrážky viacerých modelov v jednom grafe na niekoľko dní (okres). */
export default function ModelCompareChart({
  okres,
  country = "SK",
}: {
  okres: string;
  country?: CountryCode;
}) {
  const own = country === "SK";
  const { data, isLoading, isError } = useQuery<ModelChartSource>({
    queryKey: ["model-chart", country, okres],
    // priamo z prehliadača: server zdieľa denný limit Open-Meteo s inými webmi na hostingu
    queryFn: async () => {
      const center = forecastPoint(country, okres);
      if (!center) throw new Error("Okres sa nenašiel.");
      return fetchModelChart(center, okres, own);
    },
    staleTime: 30 * 60_000,
    retry: 1,
  });

  const defaults = own
    ? ["icon-eu", "aladin", "ecmwf_ifs025"]
    : ["icon_seamless", "ecmwf_ifs025", "gfs_seamless"];
  const [selected, setSelected] = useState<string[]>(defaults);
  const [view, setView] = useState<View>("both");
  const [days, setDays] = useState<number>(5);
  // uložené nastavenie až po načítaní v prehliadači (bez rozdielu pri SSR)
  useEffect(() => {
    const p = loadPrefs();
    if (p.models?.length) setSelected(p.models);
    if (p.view) setView(p.view);
    if (p.days && (DAYS as readonly number[]).includes(p.days)) setDays(p.days);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify({ models: selected, view, days }));
    } catch {
      /* súkromný režim */
    }
  }, [selected, view, days]);

  const available = useMemo(
    () => CHART_MODELS.filter((m) => (!m.own || own) && data?.[m.id]),
    [data, own],
  );
  const shown = available.filter((m) => selected.includes(m.id));
  const bucket = days <= 3 ? 3 : 6;

  const rows = useMemo(() => {
    if (!data) return [];
    return chartRows(
      data,
      shown.map((m) => m.id),
      currentHourKey(),
      days * 24,
      bucket,
    );
    // shown je odvodené z selected a available
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, selected, available, days, bucket]);

  const ticks = useMemo(() => {
    const step = days <= 3 ? 6 : 12;
    return rows.map((r) => r.time).filter((t) => Number(t.slice(11, 13)) % step === 0);
  }, [rows, days]);
  const midnights = useMemo(
    () => rows.map((r) => r.time).filter((t) => t.endsWith("T00:00")),
    [rows],
  );

  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  if (isLoading)
    return <div className="h-96 animate-pulse rounded-xl border border-border bg-card/40" />;
  if (isError || !data)
    return (
      <div className="rounded-xl border border-border bg-card/60 p-6 text-sm text-muted-foreground">
        Graf modelov sa nepodarilo načítať.
      </div>
    );

  const showT = view !== "precip";
  const showP = view !== "temp";

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-lg font-semibold">Graf modelov – okres {okres}</h2>
        <div className="flex flex-wrap gap-1.5">
          <div role="group" aria-label="Čo zobraziť" className="flex gap-1.5">
            {VIEWS.map((v) => (
              <Chip key={v.id} active={view === v.id} onClick={() => setView(v.id)}>
                {v.label}
              </Chip>
            ))}
          </div>
          <div role="group" aria-label="Počet dní" className="flex gap-1.5">
            {DAYS.map((d) => (
              <Chip key={d} active={days === d} onClick={() => setDays(d)}>
                {d} dni
              </Chip>
            ))}
          </div>
          <ModelChartImageExport input={{ okres, rows, models: shown, view, bucket }} />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card/60 p-3 pr-4">
        <div role="group" aria-label="Modely" className="mb-3 flex flex-wrap gap-1.5">
          {available.map((m) => {
            const reach = modelReach(data[m.id]);
            return (
              <Chip
                key={m.id}
                color={m.color}
                active={selected.includes(m.id)}
                title={reach ? `predpoveď do ${dayShort(reach)} ${reach.slice(11, 16)}` : undefined}
                onClick={() => toggle(m.id)}
              >
                {m.label}
                {m.own ? <span className="font-normal text-muted-foreground">SWS</span> : null}
              </Chip>
            );
          })}
        </div>

        {shown.length ? (
          <div className="h-80 w-full sm:h-96">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rows} margin={{ top: 8, right: 0, bottom: 6, left: -14 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="time"
                  ticks={ticks}
                  tickFormatter={(t: string) =>
                    t.endsWith("T00:00") ? dayShort(t) : t.slice(11, 13)
                  }
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickMargin={8}
                  tickLine={false}
                  axisLine={false}
                />
                {midnights.map((t) => (
                  <ReferenceLine
                    key={t}
                    x={t}
                    yAxisId={showT ? "temp" : "mm"}
                    stroke="var(--muted-foreground)"
                    strokeOpacity={0.35}
                  />
                ))}
                <YAxis
                  yAxisId="temp"
                  hide={!showT}
                  domain={["auto", "auto"]}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  unit="°"
                />
                <YAxis
                  yAxisId="mm"
                  orientation="right"
                  hide={!showP}
                  // pri „oboje“ zrážky v spodnej časti grafu, aby neprekrývali teplotu
                  domain={[
                    0,
                    (max: number) =>
                      view === "both"
                        ? Math.max(3, Math.ceil(max * 2.5))
                        : Math.max(1, Math.ceil(max * 1.1)),
                  ]}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                  tickFormatter={(v: number) => `${v} mm`}
                  width={52}
                />
                <Tooltip
                  content={<Tip models={shown} view={view} bucket={bucket} />}
                  cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.4 }}
                />
                {showP
                  ? shown.map((m) => (
                      <Area
                        key={`p_${m.id}`}
                        yAxisId="mm"
                        type="stepAfter"
                        dataKey={`p_${m.id}`}
                        name={m.label}
                        stroke={m.color}
                        strokeWidth={1.5}
                        strokeOpacity={0.9}
                        fill={m.color}
                        fillOpacity={view === "both" ? 0.12 : 0.18}
                        connectNulls={false}
                        dot={false}
                        activeDot={false}
                        isAnimationActive={false}
                      />
                    ))
                  : null}
                {showT
                  ? shown.map((m) => (
                      <Line
                        key={`t_${m.id}`}
                        yAxisId="temp"
                        type="monotone"
                        dataKey={`t_${m.id}`}
                        name={m.label}
                        stroke={m.color}
                        strokeWidth={m.own ? 2.75 : 2}
                        dot={false}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    ))
                  : null}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Vyber aspoň jeden model.
          </p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          {showT ? "Čiary ukazujú teplotu (ľavá os). " : ""}
          {showP ? `Vyfarbené schody sú zrážky za ${bucket} h (pravá os). ` : ""}
          Model, ktorý predpoveď na celé obdobie nemá, končí skôr – podržaním na jeho tlačidle
          uvidíš, dokedy siaha. ICON-EU a ALADIN počítame na SWS, ostatné Open-Meteo.
        </p>
      </div>
    </div>
  );
}
