import { useEffect, useId, useMemo, useRef, useState } from "react";
import { HourButtons } from "@/components/story/StoryTimeline";
import { axisHours, barColor, seriesText, storyTime, type StoryData } from "@/lib/weather-story";

const dec = (v: number) => v.toFixed(1).replace(".", ",").replace("-", "−");

type Place = { name: string; mountain: boolean; values: (number | null)[] };

/** Vlastné miesto: priebeh na vybranej stanici, pri búrkach počet bleskov v okrese. */
export function StoryPlace({ data }: { data: StoryData }) {
  const id = useId();
  const storm = data.kind === "storm";
  const places = useMemo((): Place[] => {
    const list = storm
      ? Object.entries(data.okresStrikes ?? {}).map(([name, counts]) => {
          const values = data.times.map(() => 0);
          for (const [i, n] of counts) if (i < values.length) values[i] = n;
          return { name, mountain: false, values };
        })
      : data.stations;
    return [...list].sort((a, b) => a.name.localeCompare(b.name, "sk"));
  }, [data, storm]);
  const [name, setName] = useState("");
  /** zvolený čas; null = čas najvyššej hodnoty */
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.max(220, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  if (!places.length) return null;
  const place = places.find((p) => p.name === name) ?? null;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">Ako to bolo u teba?</h2>
      <div className="mt-2 grid items-center gap-5 rounded-xl border border-border/60 bg-card/50 p-4 sm:p-5 md:grid-cols-[18rem_minmax(0,1fr)]">
        <div>
          <label htmlFor={id} className="text-sm text-muted-foreground">
            {storm ? "Okres" : "Najbližšia meteostanica"}
          </label>
          <select
            id={id}
            value={place?.name ?? ""}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-base"
          >
            <option value="">Vyber zo zoznamu</option>
            {places.map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
          </select>
          {place && <p className="mt-3 text-sm">{sentence(data, place, places)}</p>}
        </div>
        <div ref={box} className="min-w-0">
          {place ? (
            <Curve data={data} place={place} width={width} at={at} onJump={setAt} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {storm
                ? "Vyber okres a uvidíš, koľko bleskov v ňom bolo v ktorú hodinu."
                : "Vyber stanicu a uvidíš, čo namerala v ktorú hodinu, aj jej poradie medzi ostatnými."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

const shown = (data: StoryData, p: Place): (number | null)[] => {
  if (data.kind !== "rain") return p.values;
  let sum = 0;
  return p.values.map((v) => (v == null ? null : (sum = Math.round((sum + v) * 10) / 10)));
};
const peak = (values: (number | null)[]) =>
  Math.max(...values.flatMap((v) => (v == null ? [] : [v])));

function sentence(data: StoryData, p: Place, all: Place[]) {
  const values = shown(data, p);
  const max = peak(values);
  const at = storyTime(data, data.times[values.indexOf(max)]!);
  if (data.kind === "temp") {
    const min = Math.min(...values.flatMap((v) => (v == null ? [] : [v])));
    return `Teplota bola od ${dec(min)} do ${dec(max)} °C.`;
  }
  if (data.kind === "storm") {
    const total = values.reduce<number>((a, v) => a + (v ?? 0), 0);
    return `V okrese sme zachytili spolu ${total} ${total === 1 ? "blesk" : total < 5 ? "blesky" : "bleskov"}, najviac okolo ${at}.`;
  }
  const low = all.filter((q) => !q.mountain);
  const rank = low.filter((q) => peak(shown(data, q)) > max).length + 1;
  const place = p.mountain
    ? " Je to horská stanica, preto ju s ostatnými neporovnávame."
    : ` Medzi ${low.length} stanicami mimo hôr je to ${rank}. miesto.`;
  return data.kind === "wind"
    ? `Najsilnejší náraz bol ${max} km/h okolo ${at}.${place}`
    : `Spolu padlo ${dec(max)} mm.${place}`;
}

const valueText = (data: StoryData, v: number | null) =>
  v == null ? "bez údaja" : data.kind === "rain" ? `spolu ${dec(v)} mm` : seriesText(data.kind, v);

function Curve({
  data,
  place,
  width,
  at,
  onJump,
}: {
  data: StoryData;
  place: Place;
  width: number;
  at: number | null;
  onJump: (at: number) => void;
}) {
  const H = 130;
  const BASE = 106;
  const values = shown(data, place);
  const nums = values.flatMap((v) => (v == null ? [] : [v]));
  const max = Math.max(...nums);
  const min = data.kind === "temp" ? Math.min(...nums) : 0;
  const span = Math.max(max - min, data.kind === "wind" ? 54 : 1);
  const last = values.length - 1;
  const x = (i: number) => 8 + (i * (width - 16)) / last;
  const y = (v: number) => BASE - 4 - ((v - min) / span) * 88;
  const t0 = Date.parse(data.times[0]!);
  const t1 = Date.parse(data.times[last]!);
  let d = "";
  let pen = false;
  values.forEach((v, i) => {
    if (v != null) d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
    pen = v != null;
  });
  const i = Math.min(at ?? values.indexOf(max), last);
  const value = values[i] ?? null;
  const time = storyTime(data, data.times[i]!);
  return (
    <div>
      <div className="flex min-h-9 items-center justify-between gap-2 text-sm">
        <p className="tabular-nums text-muted-foreground">
          {time}: <b className="font-semibold text-foreground">{valueText(data, value)}</b>
        </p>
        <HourButtons data={data} frame={i} onJump={onJump} />
      </div>
      <div className="relative rounded has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
        <svg viewBox={`0 0 ${width} ${H}`} className="block h-auto w-full" aria-hidden>
          {axisHours(data, width).map((h) => {
            const hx = x(((h.t - t0) / (t1 - t0)) * last);
            if (hx < 0 || hx > width) return null;
            return (
              <g key={h.t}>
                <line
                  x1={hx}
                  x2={hx}
                  y1={h.label ? 6 : BASE - 5}
                  y2={BASE}
                  className={h.label ? "stroke-border/60" : "stroke-border"}
                />
                {h.label && hx > 16 && hx < width - 16 && (
                  <text
                    x={hx}
                    y={H - 7}
                    textAnchor="middle"
                    fontSize={11}
                    className="fill-muted-foreground tabular-nums"
                  >
                    {h.label}
                  </text>
                )}
              </g>
            );
          })}
          <line x1={0} x2={width} y1={BASE} y2={BASE} className="stroke-border" />
          {data.kind === "wind" && (
            <>
              <line
                x1={0}
                x2={width}
                y1={y(54)}
                y2={y(54)}
                stroke="#f2c230"
                strokeDasharray="4 5"
              />
              <text x={4} y={y(54) - 5} fontSize={11} className="fill-muted-foreground">
                54 km/h, silný vietor
              </text>
            </>
          )}
          <path
            d={d}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            className="stroke-primary"
          />
          <line x1={x(i)} x2={x(i)} y1={4} y2={BASE} className="stroke-foreground/70" />
          {value != null && (
            <circle
              cx={x(i)}
              cy={y(value)}
              r={5}
              fill={barColor(data.kind, value)}
              strokeWidth={1.5}
              className="stroke-foreground"
            />
          )}
        </svg>
        <input
          type="range"
          min={0}
          max={last}
          value={i}
          onChange={(e) => onJump(Number(e.target.value))}
          aria-label={`Čas, ${place.name}`}
          aria-valuetext={`${time}, ${valueText(data, value)}`}
          className="absolute inset-0 m-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
        />
      </div>
    </div>
  );
}
