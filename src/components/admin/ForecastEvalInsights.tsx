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
import { Card, Dot, Toggle } from "@/components/admin/StatsBits";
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
  ERROR_LIMITS,
  EVAL_STATIONS,
  MEAN_MODEL,
  modelLabel,
  type ErrorCounts,
  type EvalSeries,
  type ForecastEval,
  type ModelSummary,
  type SeriesKey,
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

export function RainBars({ models }: { models: ModelSummary[] }) {
  const rows = models
    .map((m) => ({ model: m.model, counts: [m.rain.hit, m.rain.falseAlarm, m.rain.missed] }))
    .filter((r) => sum(r.counts) > 0)
    .sort((a, b) => b.counts[0]! / sum(b.counts) - a.counts[0]! / sum(a.counts));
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

export function ErrorShares({ errors, metric }: { errors: ErrorCounts[]; metric: Metric }) {
  const precip = metric === "precip";
  const limits = ERROR_LIMITS[precip ? "precip" : "temp"];
  const unit = precip ? "mm" : "°C";
  const rows = errors
    .map((e) => ({
      model: e.model,
      counts: metric === "score" ? e.tmax.map((n, i) => n + e.tmin[i]!) : e[metric],
    }))
    .filter((r) => sum(r.counts) > 0)
    .sort((a, b) => b.counts[0]! / sum(b.counts) - a.counts[0]! / sum(a.counts));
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

export function StationTrend({
  series,
  metric,
  pick,
}: {
  series: EvalSeries;
  metric: Metric;
  pick: string;
}) {
  const [stationId, setStationId] = useState<number | null>(null);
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
    { id: pick, label: modelLabel(pick), color: "var(--eval-pick)", values: station.models[pick] },
  ].flatMap((l) => (l.values ? [{ ...l, values: l.values[key] }] : []));
  const rows = series.dates.map((date, i) => ({
    date,
    ...Object.fromEntries(lines.map((l) => [l.id, l.values[i] ?? null])),
  }));
  const name = { tmax: "max. teplota", tmin: "min. teplota", precip: "úhrn zrážok" }[key];
  return (
    <Card title={`Predpoveď a skutočnosť – ${name}`} className="mt-4">
      <label className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
        Stanica
        <select
          value={station.stationId}
          onChange={(e) => setStationId(Number(e.target.value))}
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
  11976: "left-full top-1/2 -translate-y-1/2 pl-0.5", // Tisinec
  11868: ABOVE, // Oravská Lesná
  11898: ABOVE, // Banská Bystrica
  11935: ABOVE, // Tatranská Lomnica
  11962: ABOVE, // Bardejov
  11968: ABOVE, // Košice
  11826: ABOVE, // Piešťany
  11938: "right-full top-1/2 -translate-y-1/2 pr-0.5", // Telgárt
  11934: "left-full top-1/2 -translate-y-1/2 pl-0.5", // Poprad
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

export function StationMap({
  stations,
  metric,
  pick,
}: {
  stations: ForecastEval["byStation"];
  metric: Metric;
  pick: string;
}) {
  const [mode, setMode] = useState<"best" | "pick">("best");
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
    const best = sortBy(
      s.models.filter((m) => m.model !== MEAN_MODEL && get(m) != null),
      metric,
    )[0];
    const own = s.models.find((m) => m.model === pick);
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
  return (
    <Card title={`Mapa staníc – ${title.toLowerCase()}`} className="mt-4">
      <Toggle<"best" | "pick">
        label="Čo ukazuje mapa"
        value={mode}
        onChange={setMode}
        options={[
          { value: "best", label: "Najlepší model" },
          { value: "pick", label: `Presnosť: ${shortLabel(pick)}` },
        ]}
      />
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
          const best = mode === "best";
          if (best ? !p.best : p.value == null) return null;
          const detail = best
            ? `${modelLabel(p.best!.model)}, ${show(get(p.best!), metric)}`
            : show(p.value, metric);
          return (
            <span
              key={p.id}
              title={`${p.name}: ${detail}`}
              className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/60"
              style={{
                left: `${xOf(p.lon) * 100}%`,
                top: `${yOf(p.lat) * 100}%`,
                background: best
                  ? p.best!.model === pick
                    ? "var(--eval-pick)"
                    : "var(--muted-foreground)"
                  : shade(p.value!),
              }}
            >
              <span className="sr-only">{p.name}: </span>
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
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {mode === "best"
          ? `Počet staníc, kde je model najlepší: ${[...wins]
              .sort((a, b) => b[1] - a[1])
              .map(([id, n]) => `${shortLabel(id)} ${n}`)
              .join(", ")}. Priemer SWS sa tu neráta, oranžový je zvýraznený model.`
          : `Sýtejšia červená = ${metric === "score" ? "nižšia známka" : "väčšia chyba"} v porovnaní s ostatnými stanicami.`}
      </p>
    </Card>
  );
}

/** Pod týmto počtom dní je výsledok skôr náhoda, riadok sa stlmí. */
const FEW_DAYS = 5;

export function WeatherTable({ weather, models }: { weather: WeatherErrors[]; models: string[] }) {
  if (!weather.length) return null;
  const all = weather.flatMap((w) => w.models.flatMap((m) => (m.mae == null ? [] : [m.mae])));
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  const surface = "bg-[color-mix(in_oklab,var(--card)_40%,var(--background))]";
  return (
    <Card title="Kedy sa modely mýlia – chyba teploty podľa počasia (°C)" className="mt-4">
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[760px] border-separate border-spacing-0.5 text-xs">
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
              const row = new Map(w.models.map((m) => [m.model, m.mae]));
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
        Sýtejšia červená = väčšia chyba, rámček = najlepší model. Riadky s menej ako {FEW_DAYS}{" "}
        dňami sa nefarbia.
      </p>
    </Card>
  );
}
