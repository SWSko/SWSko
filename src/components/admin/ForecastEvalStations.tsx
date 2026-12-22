import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { FeatureCollection, Position } from "geojson";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ModelName from "@/components/admin/ModelName";
import { Card, Dot } from "@/components/admin/StatsBits";
import {
  AXIS_TICK,
  METRICS,
  num,
  shortDay,
  shortLabel,
  show,
  sortBy,
  type Metric,
} from "@/components/admin/forecast-eval-bits";
import {
  EVAL_STATIONS,
  MEAN_MODEL,
  modelLabel,
  type EvalSeries,
  type ForecastEval,
  type SeriesKey,
} from "@/lib/forecast-eval";

/** Voľba mapy „najlepší model“; inak je hodnotou id modelu. */
const BEST = "best";

/** Najlepší model na stanici bez Priemeru SWS. */
const bestAt = (station: ForecastEval["byStation"][number], metric: Metric) =>
  sortBy(
    station.models.filter((m) => m.model !== MEAN_MODEL && METRICS[metric].get(m) != null),
    metric,
  )[0];

function StationTrend({
  series,
  metric,
  pick,
  stationId,
  onStation,
}: {
  series: EvalSeries;
  metric: Metric;
  pick: string;
  stationId: number | null;
  onStation: (id: number) => void;
}) {
  const station = series.stations.find((s) => s.stationId === stationId) ?? series.stations[0];
  if (!station || series.dates.length < 2) return null;
  // známka nemá nameranú hodnotu, preto sa pri nej ukáže maximum
  const key: SeriesKey = metric === "score" ? "tmax" : metric;
  const unit = key === "precip" ? "mm" : "°C";
  const lines = [
    { id: "observed", label: "Namerané", color: "var(--foreground)", values: station.observed },
    {
      id: MEAN_MODEL,
      label: modelLabel(MEAN_MODEL),
      color: "var(--eval-mean)",
      values: station.models[MEAN_MODEL],
    },
    ...(pick === MEAN_MODEL
      ? []
      : [
          {
            id: pick,
            label: modelLabel(pick),
            color: "var(--eval-pick)",
            values: station.models[pick],
          },
        ]),
  ].flatMap((l) => (l.values ? [{ ...l, values: l.values[key] }] : []));
  const rows = series.dates.map((date, i) => ({
    date,
    ...Object.fromEntries(lines.map((l) => [l.id, l.values[i] ?? null])),
  }));
  const name = { tmax: "max. teplota", tmin: "min. teplota", precip: "úhrn zrážok" }[key];
  return (
    <Card title={`${station.name}: predpoveď a skutočnosť – ${name}`} className="mt-4">
      <label className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
        Stanica
        <select
          value={station.stationId}
          onChange={(e) => onStation(Number(e.target.value))}
          className="min-w-0 rounded-lg border border-border/60 bg-background px-2 py-1.5 text-foreground"
        >
          {[...series.stations]
            .sort((a, b) => a.name.localeCompare(b.name, "sk"))
            .map((s) => (
              <option key={s.stationId} value={s.stationId}>
                {s.name}
              </option>
            ))}
        </select>
      </label>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" opacity={0.6} vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={shortDay}
              tick={AXIS_TICK}
              stroke="var(--border)"
              minTickGap={24}
            />
            <YAxis
              tick={AXIS_TICK}
              stroke="var(--border)"
              tickFormatter={(v: number) => v.toLocaleString("sk-SK")}
              domain={key === "precip" ? [0, "auto"] : ["auto", "auto"]}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
              content={({ active, label }) => {
                const i = active ? series.dates.indexOf(String(label)) : -1;
                if (i < 0) return null;
                return (
                  <div className="rounded-lg border border-border bg-popover p-2.5 text-xs text-popover-foreground shadow-lg">
                    <p className="mb-1 font-semibold">{shortDay(series.dates[i]!)}</p>
                    {lines.map((l) => {
                      const v = l.values[i];
                      return (
                        <p key={l.id} className="flex items-center gap-2">
                          <Dot color={l.color} />
                          <span className="flex-1">{l.label}</span>
                          <span className="pl-3 font-semibold tabular-nums">
                            {v == null ? "–" : `${num(v, 1)} ${unit}`}
                          </span>
                        </p>
                      );
                    })}
                  </div>
                );
              }}
            />
            {lines.map((l) => (
              <Line
                key={l.id}
                type="linear"
                dataKey={l.id}
                stroke={l.color}
                strokeWidth={2}
                dot={rows.length < 15 ? { r: 3, strokeWidth: 0, fill: l.color } : false}
                activeDot={{ r: 4 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {lines.map((l) => (
          <span key={l.id} className="inline-flex items-center gap-1.5">
            <Dot color={l.color} /> {l.label}
          </span>
        ))}
        <span>hodnoty v {unit}</span>
      </p>
    </Card>
  );
}

const MAP = { west: 16.75, east: 22.65, south: 47.65, north: 49.7 };
const MAP_W = 1000;
const MAP_H = Math.round(
  (MAP_W * (MAP.north - MAP.south)) / ((MAP.east - MAP.west) * Math.cos((48.7 * Math.PI) / 180)),
);
const xOf = (lon: number) => (lon - MAP.west) / (MAP.east - MAP.west);
const yOf = (lat: number) => (MAP.north - lat) / (MAP.north - MAP.south);

/** Kam od bodky ide popis, aby sa blízke stanice neprekrývali; ostatné ho majú dole. */
const ABOVE = "bottom-full left-1/2 -translate-x-1/2";
const BELOW = "top-full left-1/2 -translate-x-1/2";
const LABEL_SIDE: Record<number, string> = {
  11805: ABOVE, // Senica
  11976: "left-full top-1/2 -translate-y-1/2 pl-1.5", // Tisinec
  11868: ABOVE, // Oravská Lesná
  11898: ABOVE, // Banská Bystrica
  11935: ABOVE, // Tatranská Lomnica
  11962: ABOVE, // Bardejov
  11968: ABOVE, // Košice
  11826: ABOVE, // Piešťany
  11938: "right-full top-1/2 -translate-y-1/2 pr-1.5", // Telgárt
  11934: "left-full top-1/2 -translate-y-1/2 pl-1.5", // Poprad
};

/** Skratky do mapy na mobile, kde by sa celé názvy prekrývali. */
const MAP_CODE: Record<string, string> = {
  icon_eu: "I-EU",
  aladin: "ALAD",
  icon_seamless: "ICON",
  ecmwf_ifs025: "ECMW",
  meteofrance_arpege_europe: "ARPE",
  knmi_harmonie_arome_europe: "HARM",
  ukmo_seamless: "UKMO",
  gfs_seamless: "GFS",
};

function pathOf(fc: FeatureCollection): string {
  const ring = (r: Position[]) =>
    `M${r.map(([x, y]) => `${(xOf(x!) * MAP_W).toFixed(1)} ${(yOf(y!) * MAP_H).toFixed(1)}`).join("L")}Z`;
  return fc.features
    .flatMap(({ geometry: g }) =>
      g?.type === "Polygon"
        ? g.coordinates
        : g?.type === "MultiPolygon"
          ? g.coordinates.flat()
          : [],
    )
    .map(ring)
    .join("");
}

function StationMap({
  stations,
  metric,
  view,
  onView,
  models,
  stationId,
  onStation,
}: {
  stations: ForecastEval["byStation"];
  metric: Metric;
  view: string;
  onView: (view: string) => void;
  models: string[];
  stationId: number | null;
  onStation: (id: number) => void;
}) {
  const outline = useQuery({
    queryKey: ["sk-outline-path"],
    queryFn: async () => {
      const res = await fetch("/data/sk-outline.geojson");
      if (!res.ok) throw new Error(`Obrys Slovenska: HTTP ${res.status}`);
      return pathOf((await res.json()) as FeatureCollection);
    },
    staleTime: Infinity,
  });
  const { get, digits, title } = METRICS[metric];
  const points = stations.flatMap((s) => {
    const at = EVAL_STATIONS.find((e) => e.id === s.stationId);
    const best = bestAt(s, metric);
    const own = s.models.find((m) => m.model === view);
    return at ? [{ ...at, best, value: own ? get(own) : null }] : [];
  });
  const values = points.flatMap((p) => (p.value == null ? [] : [p.value]));
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  const shade = (v: number) => {
    const t = hi === lo ? 0 : (v - lo) / (hi - lo);
    return `color-mix(in oklab, var(--eval-warm) ${Math.round(15 + 85 * (metric === "score" ? 1 - t : t))}%, var(--card))`;
  };
  const wins = new Map<string, number>();
  for (const p of points) if (p.best) wins.set(p.best.model, (wins.get(p.best.model) ?? 0) + 1);
  const ranking = [...wins].sort((a, b) => b[1] - a[1]);
  const leaders = ranking.filter(([, n]) => n === ranking[0]![1]).map(([id]) => id);
  const best = view === BEST;
  return (
    <Card title={`Mapa staníc – ${title.toLowerCase()}`} className="mt-4">
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        Mapa ukazuje
        <select
          value={view}
          onChange={(e) => onView(e.target.value)}
          className="min-w-0 rounded-lg border border-border/60 bg-background px-2 py-1.5 text-foreground"
        >
          <option value={BEST}>najlepší model</option>
          {models.map((id) => (
            <option key={id} value={id}>
              presnosť: {shortLabel(id)}
            </option>
          ))}
        </select>
      </label>
      <div
        className="relative mx-auto mt-3 max-w-3xl"
        style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}
      >
        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d={outline.data ?? ""}
            fill="var(--muted)"
            stroke="var(--muted-foreground)"
            strokeOpacity={0.5}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {points.map((p) => {
          if (best ? !p.best : p.value == null) return null;
          const detail = best
            ? `${modelLabel(p.best!.model)}, ${show(get(p.best!), metric)}`
            : show(p.value, metric);
          const selected = p.id === stationId;
          return (
            <button
              key={p.id}
              type="button"
              title={`${p.name}: ${detail}`}
              aria-label={`${p.name}: ${detail}`}
              aria-pressed={selected}
              onClick={() => onStation(p.id)}
              className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/60 before:absolute before:-inset-2 ${selected ? "z-10 ring-2 ring-foreground ring-offset-1 ring-offset-background" : ""}`}
              style={{
                left: `${xOf(p.lon) * 100}%`,
                top: `${yOf(p.lat) * 100}%`,
                background: best
                  ? leaders.includes(p.best!.model)
                    ? "var(--eval-pick)"
                    : "var(--muted-foreground)"
                  : shade(p.value!),
              }}
            >
              <span
                className={`absolute whitespace-nowrap text-[9px] font-semibold leading-tight tabular-nums sm:text-xs ${LABEL_SIDE[p.id] ?? BELOW}`}
              >
                {best ? (
                  <>
                    <span className="sm:hidden">{MAP_CODE[p.best!.model]}</span>
                    <span className="hidden sm:inline">{shortLabel(p.best!.model)}</span>
                  </>
                ) : (
                  num(p.value!, digits)
                )}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Kliknutím na stanicu sa pod mapou ukáže jej predpoveď a skutočnosť.{" "}
        {best
          ? `Najlepší na staniciach: ${ranking.map(([id, n]) => `${shortLabel(id)} ${n}`).join(", ")}. Priemer SWS sa tu neráta, oranžovou je označené, kto vedie na najviac staniciach.`
          : `Sýtejšia červená = ${metric === "score" ? "nižšia známka" : "väčšia chyba"} v porovnaní s ostatnými stanicami.`}
      </p>
    </Card>
  );
}

function StationHeatmap({
  stations,
  models,
  metric,
}: {
  stations: ForecastEval["byStation"];
  models: string[];
  metric: Metric;
}) {
  const { get, digits, unit } = METRICS[metric];
  const all = stations.flatMap((s) => s.models.map(get)).filter((v): v is number => v != null);
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  /** 0 = najlepšia, 1 = najhoršia bunka tabuľky */
  const badness = (v: number) => {
    if (hi === lo) return 0;
    const t = (v - lo) / (hi - lo);
    return metric === "score" ? 1 - t : t;
  };
  return (
    <>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0.5 text-xs">
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-10 bg-[color-mix(in_oklab,var(--card)_40%,var(--background))] p-1 text-left font-medium text-muted-foreground"
              >
                Stanica
              </th>
              {models.map((id) => (
                <th
                  key={id}
                  scope="col"
                  className="p-1 text-center align-bottom font-medium text-muted-foreground"
                >
                  <ModelName id={id} short />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stations.map((s) => {
              const values = new Map(s.models.map((m) => [m.model, get(m)]));
              const row = [...values.values()].filter((v): v is number => v != null);
              const best = metric === "score" ? Math.max(...row) : Math.min(...row);
              return (
                <tr key={s.stationId}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 max-w-32 truncate bg-[color-mix(in_oklab,var(--card)_40%,var(--background))] p-1 pr-2 text-left font-medium"
                  >
                    {s.name}
                  </th>
                  {models.map((id) => {
                    const v = values.get(id);
                    const top = v != null && v === best;
                    return (
                      <td
                        key={id}
                        title={`${s.name} · ${modelLabel(id)}: ${show(v, metric)}`}
                        className={`rounded p-1 text-center tabular-nums ${top ? "font-bold outline outline-2 -outline-offset-2 outline-foreground" : ""}`}
                        style={
                          v == null
                            ? undefined
                            : {
                                background: `color-mix(in oklab, var(--eval-warm) ${Math.round(4 + badness(v) * 46)}%, var(--card))`,
                              }
                        }
                      >
                        {v == null ? "–" : num(v, digits)}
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
        Sýtejšia červená = {metric === "score" ? "nižšia známka" : `väčšia chyba (v${unit})`}.
        Rámček = najlepší model na stanici.
      </p>
    </>
  );
}

/** Kde sa modelom darí: mapa, priebeh na vybranej stanici a zbalená tabuľka. */
export default function ForecastEvalStations({
  data,
  metric,
  models,
}: {
  data: ForecastEval;
  metric: Metric;
  models: string[];
}) {
  const [view, setView] = useState(BEST);
  const [picked, setPicked] = useState<number | null>(null);
  const station = data.byStation.find((s) => s.stationId === picked) ?? data.byStation[0];
  if (!station) return null;
  const pick = view === BEST ? (bestAt(station, metric)?.model ?? MEAN_MODEL) : view;
  return (
    <>
      <StationMap
        stations={data.byStation}
        metric={metric}
        view={view}
        onView={setView}
        models={models}
        stationId={station.stationId}
        onStation={setPicked}
      />
      <StationTrend
        series={data.series}
        metric={metric}
        pick={pick}
        stationId={station.stationId}
        onStation={setPicked}
      />
      <Card className="mt-4">
        <details>
          <summary className="cursor-pointer text-sm font-semibold">
            Všetky stanice a modely v tabuľke – {METRICS[metric].title.toLowerCase()}
          </summary>
          <div className="mt-3">
            <StationHeatmap stations={data.byStation} models={models} metric={metric} />
          </div>
        </details>
      </Card>
    </>
  );
}
