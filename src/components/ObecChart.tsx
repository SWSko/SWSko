import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { ObecHour } from "@/lib/obec-forecast";

const LEFT = 34;
const RIGHT = 8;
const comma = (v: number) => v.toFixed(1).replace(".", ",");
const whole = (v: number) => {
  const r = Math.round(v);
  return r < 0 ? `−${-r}` : `${r}`;
};

const PANELS = [
  { key: "temp", label: "Teplota °C", color: "#f97316", height: 130 },
  { key: "precip", label: "Zrážky mm za hodinu", color: "#0ea5e9", height: 70 },
  { key: "gust", label: "Nárazy vetra km/h", color: "#14b8a6", height: 70 },
] as const;
type Key = (typeof PANELS)[number]["key"];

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

function dayLabel(time: string, wide: boolean): string {
  const wd = new Date(`${time.slice(0, 10)}T12:00:00`).toLocaleDateString("sk-SK", {
    weekday: "short",
  });
  return wide ? `${wd} ${Number(time.slice(8, 10))}. ${Number(time.slice(5, 7))}.` : wd;
}

/** Priebeh celého výpočtu: tri grafy pod sebou so spoločnou časovou osou (vlastné SVG, bez knižnice). */
export default function ObecChart({ hours }: { hours: ObecHour[] }) {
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
  const plot = Math.max(1, width - LEFT - RIGHT);
  const step = plot / Math.max(1, n);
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

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT;
    setActive(Math.max(0, Math.min(n - 1, Math.floor(px / step))));
  };
  const h = active == null ? null : hours[active];

  return (
    <div className="rounded-xl border border-border bg-card/60 p-3">
      <p className="min-h-5 text-sm tabular-nums" aria-live="off">
        {h ? (
          <>
            <b>
              {dayLabel(h.time, true)} {h.time.slice(11, 16)}
            </b>{" "}
            · {h.temp == null ? "–" : `${whole(h.temp)}°`} · {comma(h.precip)} mm
            {h.type ? ` (${h.type})` : ""} · {h.gust == null ? "–" : `${Math.round(h.gust)} km/h`}
          </>
        ) : (
          <span className="text-muted-foreground">
            Prejdi po grafe a uvidíš hodnoty danej hodiny.
          </span>
        )}
      </p>
      <div
        ref={box}
        className="mt-2 touch-pan-y select-none"
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setActive(null)}
      >
        {PANELS.map((p) => {
          const values = hours.map((v) => v[p.key]);
          const known = values.filter((v): v is number => v != null);
          if (!width || !known.length)
            return <div key={p.key} style={{ height: p.height + 26 }} aria-hidden />;
          const [lo, hi] = axisRange(p.key, known);
          const y = (v: number) => 4 + (1 - (v - lo) / (hi - lo)) * (p.height - 8);
          const ticks = p.key === "temp" ? [lo, (lo + hi) / 2, hi] : [lo, hi];
          let pen = false;
          const path = values
            .map((v, i) => {
              if (v == null) {
                pen = false;
                return "";
              }
              const cmd = `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
              pen = true;
              return cmd;
            })
            .join("");
          const val = active == null ? null : values[active];
          return (
            <figure key={p.key} className="mt-1">
              <figcaption className="text-xs text-muted-foreground">{p.label}</figcaption>
              <svg
                width={width}
                height={p.height}
                role="img"
                aria-label={`${p.label}: od ${whole(Math.min(...known))} do ${whole(Math.max(...known))}`}
              >
                {ticks.map((t) => (
                  <g key={t}>
                    <line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} stroke="var(--border)" />
                    <text
                      x={LEFT - 6}
                      y={y(t) + (t === hi ? 7 : t === lo ? 0 : 4)}
                      textAnchor="end"
                      fontSize="11"
                      fill="var(--muted-foreground)"
                    >
                      {Number.isInteger(t) ? whole(t) : comma(t).replace("-", "−")}
                    </text>
                  </g>
                ))}
                {days.slice(1).map((d) => (
                  <line
                    key={d.time}
                    x1={LEFT + d.from * step}
                    x2={LEFT + d.from * step}
                    y1={0}
                    y2={p.height}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                ))}
                {p.key === "precip" ? (
                  values.map((v, i) =>
                    v ? (
                      <rect
                        key={i}
                        x={x(i) - (step * 0.8) / 2}
                        width={Math.max(1, step * 0.8)}
                        y={y(v)}
                        height={y(0) - y(v)}
                        fill={p.color}
                      />
                    ) : null,
                  )
                ) : (
                  <path
                    d={path}
                    fill="none"
                    stroke={p.color}
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {active != null ? (
                  <line
                    x1={x(active)}
                    x2={x(active)}
                    y1={0}
                    y2={p.height}
                    stroke="var(--foreground)"
                    strokeOpacity="0.5"
                  />
                ) : null}
                {active != null && val != null && p.key !== "precip" ? (
                  <circle
                    cx={x(active)}
                    cy={y(val)}
                    r="4"
                    fill={p.color}
                    stroke="var(--card)"
                    strokeWidth="2"
                  />
                ) : null}
              </svg>
            </figure>
          );
        })}
        <div className="relative h-5 text-xs text-muted-foreground" aria-hidden>
          {width
            ? days
                .filter((d) => (d.to - d.from) * step >= 28)
                .map((d) => (
                  <span
                    key={d.time}
                    className="absolute -translate-x-1/2 whitespace-nowrap"
                    style={{ left: LEFT + ((d.from + d.to) / 2) * step }}
                  >
                    {dayLabel(d.time, (d.to - d.from) * step >= 70)}
                  </span>
                ))
            : null}
        </div>
      </div>
    </div>
  );
}
