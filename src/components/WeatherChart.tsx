import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from "react";
import { CloudRain, Thermometer, Wind } from "lucide-react";
import type { PrecipType } from "@/lib/district-forecast.types";

/** Hodina grafu; nepovinné údaje sa ukážu, len keď ich zdroj má. */
export type ChartHour = {
  time: string;
  temp: number | null;
  precip: number;
  /** nový sneh v mm vody */
  snow: number;
  /** nový sneh v cm; bez neho platí 1 mm vody ≈ 1 cm */
  snowCm?: number;
  gust: number | null;
  type: PrecipType | null;
  /** pocitová teplota */
  apparent?: number | null;
  /** pravdepodobnosť zrážok v % */
  prob?: number | null;
};

const LEFT = 34;
const RIGHT = 10;
const comma = (v: number) => v.toFixed(1).replace(".", ",");
const whole = (v: number) => {
  const r = Math.round(v);
  return r < 0 ? `−${-r}` : `${r}`;
};

/** Každý jav má vlastnú farbu, podklad aj ikonu, aby na seba nesplývali. */
const PANELS = [
  { key: "temp", label: "Teplota", unit: "°C", color: "#f97316", height: 140, Icon: Thermometer },
  { key: "precip", label: "Zrážky", unit: "mm/h", color: "#0ea5e9", height: 90, Icon: CloudRain },
  { key: "gust", label: "Nárazy vetra", unit: "km/h", color: "#10b981", height: 90, Icon: Wind },
] as const;
type Key = (typeof PANELS)[number]["key"];

const RAIN = "fill-sky-600 dark:fill-sky-500";
const SNOW = "fill-slate-400 dark:fill-slate-100";
const ICE = "fill-red-600 dark:fill-red-500";

/** Rozsah osi: teplota podľa hodnôt po 5 °C, ostatné od nuly. */
export function axisRange(key: Key, values: number[]): [number, number] {
  if (key === "temp") {
    const lo = Math.floor(Math.min(...values) / 5) * 5;
    const hi = Math.ceil(Math.max(...values) / 5) * 5;
    return [lo, hi > lo ? hi : lo + 5];
  }
  const max = Math.max(0, ...values);
  return [0, key === "gust" ? Math.max(40, Math.ceil(max / 20) * 20) : Math.max(2, Math.ceil(max))];
}

/** Značky osi: teplota po 5 °C (pri veľkom rozsahu po 10), ostatné nula, stred a maximum. */
export function axisTicks(key: Key, lo: number, hi: number): number[] {
  if (key !== "temp") return [lo, hi / 2, hi];
  const step = hi - lo > 20 ? 10 : 5;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) out.push(t);
  return out;
}

/** Stĺpec zrážok rozdelený na dážď, sneh a mrznúci dážď (mm vody). */
export function precipParts(h: Pick<ChartHour, "precip" | "snow" | "type">) {
  const snow = Math.min(Math.max(h.snow, 0), h.precip);
  const liquid = h.precip - snow;
  return h.type === "mrznúci dážď"
    ? { rain: 0, snow, ice: liquid }
    : { rain: liquid, snow, ice: 0 };
}

function dayLabel(time: string, wide: boolean): string {
  const wd = new Date(`${time.slice(0, 10)}T12:00:00`).toLocaleDateString("sk-SK", {
    weekday: "short",
  });
  return wide ? `${wd} ${Number(time.slice(8, 10))}. ${Number(time.slice(5, 7))}.` : wd;
}

function precipText(h: ChartHour): string {
  const prob = h.prob == null ? "" : ` · šanca ${Math.round(h.prob)} %`;
  if (h.precip < 0.05) return prob ? `0 mm${prob}` : "bez zrážok";
  const snow = precipParts(h).snow;
  return `${comma(h.precip)} mm${h.type ? ` · ${h.type}` : ""}${
    snow >= 0.05 && h.type !== "dážď" ? ` · sneh asi ${comma(h.snowCm ?? snow)} cm` : ""
  }${prob}`;
}

function Swatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <svg width="10" height="10" aria-hidden>
        <rect width="10" height="10" rx="2" className={className} />
      </svg>
      {label}
    </span>
  );
}

/** Priebeh predpovede: teplota, zrážky a vietor v samostatných poliach so spoločným časom. */
export default function WeatherChart({ hours }: { hours: ChartHour[] }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = hours.length;
  const step = Math.max(1, width - LEFT - RIGHT) / Math.max(1, n);
  const x = (i: number) => LEFT + (i + 0.5) * step;

  /** úseky dní na osi */
  const days = useMemo(() => {
    const out: Array<{ time: string; from: number; to: number }> = [];
    hours.forEach((h, i) => {
      const last = out[out.length - 1];
      if (last && last.time.slice(0, 10) === h.time.slice(0, 10)) last.to = i + 1;
      else out.push({ time: h.time, from: i, to: i + 1 });
    });
    return out;
  }, [hours]);
  /** pri jednom dni sú na osi hodiny, pri viacerých dni */
  const hourly = n <= 30;
  const feels = hours.some((v) => v.apparent != null);
  const kinds = useMemo(() => {
    const parts = hours.map(precipParts);
    return {
      cm: hours.some((v) => v.snowCm != null),
      snow: parts.some((p) => p.snow >= 0.05),
      ice: parts.some((p) => p.ice >= 0.05),
    };
  }, [hours]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT;
    setActive(Math.max(0, Math.min(n - 1, Math.floor(px / step))));
  };
  const h = active == null ? null : (hours[active] ?? null);

  const summary = (key: Key, known: number[]): string => {
    if (key === "precip") {
      if (h) return precipText(h);
      const sum = hours.reduce((a, v) => a + v.precip, 0);
      return sum < 0.05 ? "bez zrážok" : `spolu ${comma(sum)} mm`;
    }
    const unit = key === "temp" ? "°C" : "km/h";
    if (h) {
      const v = h[key];
      const extra =
        key === "temp" && h.apparent != null ? ` · pocitovo ${whole(h.apparent)} °C` : "";
      return v == null ? "–" : `${whole(v)} ${unit}${extra}`;
    }
    return key === "temp"
      ? `${whole(Math.min(...known))} až ${whole(Math.max(...known))} °C`
      : `najviac ${whole(Math.max(...known))} km/h`;
  };

  return (
    <div>
      <p className="mb-2 min-h-5 text-sm text-muted-foreground">
        {h ? (
          <b className="text-foreground">
            {dayLabel(h.time, true)} {h.time.slice(11, 16)}
          </b>
        ) : (
          "Prejdi po grafe a uvidíš hodnoty danej hodiny."
        )}
      </p>
      <div
        ref={box}
        className="touch-pan-y select-none space-y-3"
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setActive(null)}
      >
        {PANELS.map((p) => {
          const values = hours.map((v) => v[p.key]);
          const known = values.filter((v): v is number => v != null);
          if (!width || !known.length)
            return <div key={p.key} style={{ height: p.height + 66 }} aria-hidden />;
          const extra =
            p.key === "temp" ? hours.flatMap((v) => (v.apparent == null ? [] : [v.apparent])) : [];
          const [lo, hi] = axisRange(p.key, [...known, ...extra]);
          const y = (v: number) => 6 + (1 - (v - lo) / (hi - lo)) * (p.height - 12);
          // súvislé úseky čiary; diera v dátach čiaru preruší
          const segments = (list: Array<number | null | undefined>) => {
            const out: Array<Array<[number, number]>> = [];
            list.forEach((v, i) => {
              if (v == null) return;
              if (i === 0 || list[i - 1] == null) out.push([]);
              out[out.length - 1]!.push([x(i), y(v)]);
            });
            return out;
          };
          const runs = segments(values);
          const line = (r: Array<[number, number]>) =>
            r.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)} ${b.toFixed(1)}`).join("");
          const val = active == null ? null : values[active];
          return (
            <figure
              key={p.key}
              className="overflow-hidden rounded-xl border"
              style={{
                borderColor: `color-mix(in srgb, ${p.color} 45%, var(--border))`,
                background: `color-mix(in srgb, ${p.color} 9%, var(--card))`,
              }}
            >
              <figcaption
                className="flex flex-wrap items-center gap-x-2 px-3 py-2 text-sm"
                style={{ background: `color-mix(in srgb, ${p.color} 16%, transparent)` }}
              >
                <p.Icon className="h-4 w-4 shrink-0" style={{ color: p.color }} aria-hidden />
                <b>{p.label}</b>
                <span className="text-xs text-muted-foreground">{p.unit}</span>
                <span className="ml-auto text-right font-semibold tabular-nums">
                  {summary(p.key, known)}
                </span>
              </figcaption>
              <svg
                width={width - 2}
                height={p.height + 22}
                className="mt-1 block"
                role="img"
                aria-label={`${p.label}: ${whole(Math.min(...known))} až ${whole(Math.max(...known))} ${p.unit}`}
              >
                <defs>
                  <linearGradient id={`${id}-${p.key}`} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor={p.color} stopOpacity="0.4" />
                    <stop offset="1" stopColor={p.color} stopOpacity="0.04" />
                  </linearGradient>
                </defs>
                {axisTicks(p.key, lo, hi).map((t) => (
                  <g key={t}>
                    <line
                      x1={LEFT}
                      x2={width - RIGHT}
                      y1={y(t)}
                      y2={y(t)}
                      stroke="var(--muted-foreground)"
                      // nula je pri teplote dôležitá hranica
                      strokeOpacity={p.key === "temp" && t === 0 ? 0.8 : 0.22}
                    />
                    <text
                      x={LEFT - 6}
                      y={y(t) + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="var(--muted-foreground)"
                    >
                      {Number.isInteger(t) ? whole(t) : comma(t)}
                    </text>
                  </g>
                ))}
                {days.map((d, i) => (
                  <g key={d.time}>
                    {i ? (
                      <line
                        x1={LEFT + d.from * step}
                        x2={LEFT + d.from * step}
                        y1={0}
                        y2={p.height + 18}
                        stroke="var(--muted-foreground)"
                        strokeOpacity="0.45"
                        strokeDasharray="3 3"
                      />
                    ) : null}
                    {!hourly && (d.to - d.from) * step >= 28 ? (
                      <text
                        x={LEFT + ((d.from + d.to) / 2) * step}
                        y={p.height + 14}
                        textAnchor="middle"
                        fontSize="11"
                        fill="var(--muted-foreground)"
                      >
                        {dayLabel(d.time, (d.to - d.from) * step >= 70)}
                      </text>
                    ) : null}
                  </g>
                ))}
                {hourly
                  ? hours.map((v, i) =>
                      Number(v.time.slice(11, 13)) % 3 === 0 ? (
                        <text
                          key={v.time}
                          // posledný popis nesmie vyjsť za okraj
                          x={Math.min(x(i), width - 22)}
                          y={p.height + 14}
                          textAnchor="middle"
                          fontSize="11"
                          fill="var(--muted-foreground)"
                        >
                          {v.time.slice(11, 16)}
                        </text>
                      ) : null,
                    )
                  : null}
                {p.key === "temp"
                  ? segments(hours.map((v) => v.apparent)).map((r) => (
                      <path
                        key={`a${r[0]![0]}`}
                        d={line(r)}
                        fill="none"
                        stroke="var(--muted-foreground)"
                        strokeWidth="1.5"
                        strokeDasharray="4 4"
                      />
                    ))
                  : null}
                {p.key === "precip"
                  ? hours.map((v, i) => {
                      if (v.precip <= 0) return null;
                      const { rain, snow, ice } = precipParts(v);
                      const w = Math.max(1, step * 0.8);
                      let base = 0;
                      return (
                        [
                          [rain, RAIN],
                          [ice, ICE],
                          [snow, SNOW],
                        ] as const
                      ).map(([amount, cls]) => {
                        if (amount <= 0) return null;
                        const top = y(base + amount);
                        const height = y(base) - top;
                        base += amount;
                        return (
                          <rect
                            key={`${i}${cls}`}
                            x={x(i) - w / 2}
                            y={top}
                            width={w}
                            height={height}
                            className={cls}
                          />
                        );
                      });
                    })
                  : runs.map((r) => (
                      <g key={r[0]![0]}>
                        <path
                          d={`${line(r)}L${r[r.length - 1]![0]} ${y(lo)}L${r[0]![0]} ${y(lo)}Z`}
                          fill={`url(#${id}-${p.key})`}
                        />
                        <path
                          d={line(r)}
                          fill="none"
                          stroke={p.color}
                          strokeWidth="2.5"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                        />
                      </g>
                    ))}
                {active != null ? (
                  <line
                    x1={x(active)}
                    x2={x(active)}
                    y1={0}
                    y2={p.height}
                    stroke="var(--foreground)"
                    strokeOpacity="0.6"
                  />
                ) : null}
                {active != null && val != null && p.key !== "precip" ? (
                  <circle
                    cx={x(active)}
                    cy={y(val)}
                    r="4.5"
                    fill={p.color}
                    stroke="var(--card)"
                    strokeWidth="2"
                  />
                ) : null}
              </svg>
              {p.key === "temp" && feels ? (
                <p className="px-3 pb-2 text-xs text-muted-foreground">
                  Plná čiara je teplota, čiarkovaná pocitová teplota.
                </p>
              ) : null}
              {p.key === "precip" && known.some((v) => v >= 0.05) ? (
                <p className="flex flex-wrap gap-x-4 gap-y-1 px-3 pb-2 text-xs text-muted-foreground">
                  <Swatch className={RAIN} label="dážď" />
                  {kinds.snow ? (
                    <Swatch
                      className={SNOW}
                      label={kinds.cm ? "sneh" : "sneh (1 mm je asi 1 cm)"}
                    />
                  ) : null}
                  {kinds.ice ? <Swatch className={ICE} label="mrznúci dážď" /> : null}
                </p>
              ) : null}
            </figure>
          );
        })}
      </div>
    </div>
  );
}
