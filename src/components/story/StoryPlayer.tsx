import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PauseIcon, PlayIcon } from "lucide-react";
import { loadGeo } from "@/lib/geo-cache";
import { makeProjection, polygonsOf } from "@/lib/report-image";
import { STORY_RADAR, storyRadarPixels } from "@/lib/story-radar";
import {
  barColor,
  barHeights,
  frameOfMoment,
  momentAt,
  spreadLabels,
  STORY_BARS,
  storyClock,
  storyLegend,
  storyTime,
  storyView,
  type StoryData,
} from "@/lib/weather-story";
import { StoryPlace } from "@/components/story/StoryPlace";

const W = 1000;
const H = 500;
const BOX = { x: 8, y: 8, w: W - 16, h: H - 16 };
/** celé prehranie trvá asi 15 sekúnd, jedna snímka najviac 0,4 s */
const frameMs = (n: number) => Math.min(400, 15_000 / n);

function radarUrl(text: string): string {
  const c = document.createElement("canvas");
  c.width = STORY_RADAR.cols;
  c.height = STORY_RADAR.rows;
  c.getContext("2d")?.putImageData(new ImageData(storyRadarPixels(text), c.width, c.height), 0, 0);
  return c.toDataURL();
}

/** Mapa s prehrávaním, časová os, zoznam udalostí a výber vlastného miesta. */
export function StoryPlayer({ data }: { data: StoryData }) {
  const count = data.times.length;
  /** null = zhrnutie celého obdobia */
  const [frame, setFrame] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [width, setWidth] = useState(700);
  const stage = useRef<HTMLDivElement>(null);
  const clip = useId();
  const geo = useQuery({
    queryKey: ["geo", "sk-districts"],
    queryFn: () => loadGeo(),
    staleTime: Infinity,
  });

  // číslice na mape majú mať na každej obrazovke rovnakú veľkosť
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.max(200, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => setFrame((f) => Math.min(count - 1, (f ?? -1) + 1)),
      frameMs(count),
    );
    return () => clearInterval(timer);
  }, [playing, count]);
  useEffect(() => {
    if (playing && frame === count - 1) setPlaying(false);
  }, [playing, frame, count]);

  const shapes = useMemo(() => {
    if (!geo.data) return null;
    const project = makeProjection(geo.data, BOX);
    const path = (ring: number[][]) =>
      `M${ring
        .map(([lon, lat]) =>
          project(lon!, lat!)
            .map((v) => v.toFixed(1))
            .join(" "),
        )
        .join("L")}Z`;
    const [x, y] = project(STORY_RADAR.west, STORY_RADAR.north);
    const [x2, y2] = project(STORY_RADAR.east, STORY_RADAR.south);
    return {
      project,
      radar: { x, y, width: x2 - x, height: y2 - y },
      districts: geo.data.features.map((f) => ({
        name: String(f.properties?.["name"] ?? ""),
        d: polygonsOf(f).map(path).join(""),
      })),
    };
  }, [geo.data]);

  const view = useMemo(() => storyView(data, frame), [data, frame]);
  const radar = useMemo(() => (view.radar ? radarUrl(view.radar) : null), [view.radar]);
  const heights = useMemo(() => barHeights(data), [data]);
  const unit = W / width;
  const dots = useMemo(() => {
    if (!shapes) return [];
    return view.dots.map((d) => {
      const [x, y] = shapes.project(d.lon, d.lat);
      return { ...d, x, y };
    });
  }, [shapes, view.dots]);
  const labels = spreadLabels(
    dots.filter((d) => d.strong),
    { x: 34 * unit, y: 20 * unit },
    width < 500 ? 12 : 26,
  );
  const current = frame == null ? -1 : momentAt(data, frame);
  const jump = (f: number) => {
    setPlaying(false);
    setFrame(f);
  };
  const toggle = () => {
    if (playing) return setPlaying(false);
    if (frame == null || frame >= count - 1) setFrame(0);
    setPlaying(true);
  };
  const clock = frame == null ? "Celé obdobie" : storyTime(data, data.times[frame]!);
  const hours = axisHours(data, width);

  return (
    <div>
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <p className="text-3xl font-bold leading-none tracking-tight tabular-nums sm:text-4xl">
            {clock}
          </p>
          <p className="mt-1.5 min-h-5 text-sm text-muted-foreground">{view.note}</p>
          <div ref={stage} className="mt-2" style={{ aspectRatio: `${W} / ${H}` }}>
            {shapes && (
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="h-auto w-full"
                role="img"
                aria-label={`Mapa Slovenska, ${clock}: ${view.note}`}
              >
                <clipPath id={clip}>
                  {shapes.districts.map((d) => (
                    <path key={d.name} d={d.d} />
                  ))}
                </clipPath>
                <g strokeWidth={0.7 * unit} className="stroke-muted-foreground/40">
                  {shapes.districts.map((d) => (
                    <path
                      key={d.name}
                      d={d.d}
                      className="transition-[fill] duration-300 motion-reduce:transition-none"
                      style={{
                        fill: view.fills[d.name]
                          ? `color-mix(in srgb, ${view.fills[d.name]} ${data.kind === "temp" ? 70 : 45}%, var(--muted))`
                          : "var(--muted)",
                      }}
                    >
                      <title>{d.name}</title>
                    </path>
                  ))}
                </g>
                {radar && (
                  <image
                    href={radar}
                    {...shapes.radar}
                    preserveAspectRatio="none"
                    clipPath={`url(#${clip})`}
                  />
                )}
                {view.strikes.map(([lat, lon], i) => {
                  const [x, y] = shapes.project(lon, lat);
                  return (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r={2.4 * unit}
                      fill="#fff7c2"
                      stroke="#b45309"
                      strokeWidth={0.8 * unit}
                    />
                  );
                })}
                {[...dots].reverse().map((d) => (
                  <circle
                    key={d.id}
                    cx={d.x}
                    cy={d.y}
                    r={(d.strong ? 4.5 : 1.8) * unit}
                    fill={d.color}
                    stroke={d.strong ? "#0b1422" : "none"}
                    strokeWidth={1.2 * unit}
                  />
                ))}
                {labels.map((d) => (
                  <text
                    key={d.id}
                    x={d.x}
                    y={d.y - 7 * unit}
                    textAnchor="middle"
                    fontSize={13 * unit}
                    fontWeight={700}
                    fill="#fff"
                    stroke="#0b1422"
                    strokeWidth={3 * unit}
                    paintOrder="stroke"
                    strokeLinejoin="round"
                  >
                    {d.text}
                  </text>
                ))}
              </svg>
            )}
            {geo.error && (
              <p className="text-sm text-destructive">Mapu sa nepodarilo načítať. Obnov stránku.</p>
            )}
          </div>
          <div className="mt-3 grid grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-3">
            <button
              type="button"
              onClick={toggle}
              aria-label={playing ? "Zastaviť" : "Prehrať"}
              className="grid h-13 w-13 place-items-center rounded-full bg-primary text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {playing ? (
                <PauseIcon className="h-6 w-6" aria-hidden />
              ) : (
                <PlayIcon className="ml-0.5 h-6 w-6" aria-hidden />
              )}
            </button>
            <div>
              <div className="relative h-18 rounded has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
                <div className="flex h-full items-end gap-px sm:gap-0.5" aria-hidden>
                  {heights.map((h, i) => (
                    <span
                      key={i}
                      className="flex-1 rounded-t-sm"
                      style={{
                        height: `${h * 100}%`,
                        background: barColor(data.kind, data.series[i]!),
                        opacity: frame == null || i === frame ? 1 : i < frame ? 0.65 : 0.25,
                      }}
                    />
                  ))}
                </div>
                <input
                  type="range"
                  min={0}
                  max={count - 1}
                  value={frame ?? count - 1}
                  onChange={(e) => jump(Number(e.target.value))}
                  aria-label="Čas"
                  aria-valuetext={clock}
                  className="absolute inset-0 m-0 h-full w-full cursor-ew-resize opacity-0"
                />
              </div>
              <div className="relative mt-1 h-4 text-xs text-muted-foreground tabular-nums">
                {hours.map((h) => (
                  <span
                    key={h.at}
                    className="absolute -translate-x-1/2 whitespace-nowrap"
                    style={{ left: `${h.at}%` }}
                  >
                    {h.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            {storyLegend(data.kind).map((l) => (
              <span key={l.label} className="inline-flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-sm" style={{ background: l.color }} aria-hidden />
                {l.label}
              </span>
            ))}
            <span>Stĺpce: {STORY_BARS[data.kind]}</span>
          </div>
        </div>
        <div>
          <h2 className="text-lg font-semibold">Ako to išlo za sebou</h2>
          <ol className="mt-2">
            {data.moments.map((m, i) => (
              <li key={`${m.at}-${i}`}>
                <button
                  type="button"
                  onClick={() => jump(frameOfMoment(data, m.at))}
                  aria-current={i === current ? "step" : undefined}
                  className={`flex w-full gap-3 rounded-lg px-2.5 py-2.5 text-left text-sm hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring ${
                    i === current ? "bg-muted" : ""
                  }`}
                >
                  <time
                    dateTime={m.at}
                    className={`shrink-0 font-semibold tabular-nums ${i === current ? "text-primary" : "text-muted-foreground"}`}
                  >
                    {storyTime(data, m.at)}
                  </time>
                  <span className="min-w-0">
                    <b className="block font-semibold">{m.title}</b>
                    <span className="text-muted-foreground">{m.text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <StoryPlace data={data} />
    </div>
  );
}

/** Popisy celých hodín pod stĺpcami; poloha v percentách. */
function axisHours(data: StoryData, width: number) {
  const from = Date.parse(data.from);
  const span = Date.parse(data.to) - from;
  const most = Math.max(3, Math.floor(width / 62));
  const step = [1, 2, 3, 4, 6, 8, 12].find((h) => span / 3_600_000 / h <= most) ?? 12;
  const out: { at: number; label: string }[] = [];
  for (let t = Math.ceil(from / 3_600_000) * 3_600_000; t <= from + span; t += 3_600_000) {
    const hour = Number(storyClock(t).split(":")[0]);
    const at = ((t - from) / span) * 100;
    if (hour % step === 0 && at > 2 && at < 98) out.push({ at, label: `${hour} h` });
  }
  return out;
}
