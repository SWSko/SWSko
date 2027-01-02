import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from "lucide-react";
import {
  axisHours,
  barColor,
  barHeights,
  seriesText,
  STORY_BARS,
  stepHour,
  storyClock,
  storyTime,
  type StoryData,
} from "@/lib/weather-story";

/** Nízky graf pod mapou: prehrávanie, stĺpce s hodinami a posúvanie ťahaním. */
export function StoryTimeline({
  data,
  frame,
  playing,
  width,
  onJump,
  onToggle,
}: {
  data: StoryData;
  /** null = celé obdobie */
  frame: number | null;
  playing: boolean;
  /** šírka mapy v bodoch, podľa nej sa volí hustota popisov */
  width: number;
  onJump: (frame: number) => void;
  onToggle: () => void;
}) {
  const count = data.times.length;
  const heights = barHeights(data);
  const hours = axisHours(data, width - 48);
  const at = frame ?? count - 1;
  const x = `${((at + 0.5) / count) * 100}%`;
  const range = `${storyTime(data, data.times[at - 1] ?? data.from)} – ${storyClock(data.times[at]!)}`;
  const value = seriesText(data.kind, data.series[at]!);
  const name = STORY_BARS[data.kind];
  return (
    <div className="mt-3">
      <div className="flex min-h-9 items-center gap-1 text-xs text-muted-foreground">
        <p className="min-w-0 flex-1 tabular-nums">
          {name[0]!.toUpperCase() + name.slice(1)}
          {frame != null && (
            <>
              {", "}
              <span className="whitespace-nowrap">{range}</span>:{" "}
              <b className="whitespace-nowrap font-semibold text-foreground">{value}</b>
            </>
          )}
        </p>
        <HourButtons data={data} frame={frame} onJump={onJump} />
      </div>
      <div className="mt-1 grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3">
        <button
          type="button"
          onClick={onToggle}
          aria-label={playing ? "Zastaviť" : "Prehrať"}
          className="grid h-9 w-9 place-items-center rounded-full border border-border text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {playing ? (
            <PauseIcon className="h-4 w-4" aria-hidden />
          ) : (
            <PlayIcon className="ml-0.5 h-4 w-4" aria-hidden />
          )}
        </button>
        <div>
          <div className="relative h-9 rounded has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
            <div className="flex h-full items-end gap-px" aria-hidden>
              {heights.map((h, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-t-[1px]"
                  style={{
                    height: `${h * 100}%`,
                    background: barColor(data.kind, data.series[i]!),
                    opacity: frame == null ? 0.7 : i === frame ? 1 : i < frame ? 0.6 : 0.25,
                  }}
                />
              ))}
            </div>
            {frame != null && (
              <div
                className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-foreground"
                style={{ left: x }}
                aria-hidden
              >
                <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-foreground" />
              </div>
            )}
            <input
              type="range"
              min={0}
              max={count - 1}
              value={at}
              onChange={(e) => onJump(Number(e.target.value))}
              aria-label="Čas na mape"
              aria-valuetext={
                frame == null ? "Celé obdobie" : `${storyTime(data, data.times[at]!)}, ${value}`
              }
              className="absolute -bottom-5 left-0 m-0 h-[calc(100%+1.25rem)] w-full cursor-ew-resize touch-pan-y opacity-0"
            />
          </div>
          <div
            className="relative mt-1.5 h-4 text-[11px] text-muted-foreground tabular-nums"
            aria-hidden
          >
            {hours.map((h) =>
              h.label ? (
                <span
                  key={h.at}
                  className="absolute -translate-x-1/2 whitespace-nowrap"
                  style={{ left: `${h.at}%` }}
                >
                  {h.label}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Malé šípky o hodinu späť a dopredu. */
export function HourButtons({
  data,
  frame,
  onJump,
}: {
  data: StoryData;
  frame: number | null;
  onJump: (frame: number) => void;
}) {
  const cls =
    "grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ring";
  return (
    <div className="flex items-center">
      <button
        type="button"
        className={cls}
        aria-label="O hodinu späť"
        title="O hodinu späť"
        disabled={frame === 0}
        onClick={() => onJump(stepHour(data, frame, -1))}
      >
        <ChevronLeftIcon className="h-4 w-4" aria-hidden />
      </button>
      <span className="text-xs text-muted-foreground">hodina</span>
      <button
        type="button"
        className={cls}
        aria-label="O hodinu ďalej"
        title="O hodinu ďalej"
        disabled={frame === data.times.length - 1}
        onClick={() => onJump(stepHour(data, frame, 1))}
      >
        <ChevronRightIcon className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
