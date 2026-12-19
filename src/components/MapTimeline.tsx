import { useEffect, useRef, useState } from "react";
import { Pause, Play, SkipForward } from "lucide-react";
import { useT } from "@/i18n";

/**
 * Spoločná časová os pre mapy (hlásenia, blesky, zrážky).
 * Posledný snímok = „teraz“. Prehrávanie beží v slučke.
 */
export default function MapTimeline({
  frames,
  index,
  onIndex,
  loading = false,
  className = "",
  holdLastMs = 0,
  liveIndex,
}: {
  /** časy snímkov v ms, vzostupne (posledný = najnovší) */
  frames: number[];
  index: number;
  onIndex: (i: number) => void;
  loading?: boolean;
  className?: string;
  /** pauza (ms) navyše na poslednom snímku pred návratom na začiatok */
  holdLastMs?: number;
  /** index snímku „teraz“; snímky za ním sú odhad do budúcnosti (predvolene posledný) */
  liveIndex?: number;
}) {
  const t = useT();
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const onIndexRef = useRef(onIndex);
  onIndexRef.current = onIndex;
  const indexRef = useRef(index);
  indexRef.current = index;
  const count = frames.length;
  const live = Math.min(liveIndex ?? count - 1, count - 1);
  const isLive = index === live;
  const isFuture = index > live;

  useEffect(() => {
    if (!playing || count < 2) return;
    const step = 900 / speed;
    let timer = 0;
    const tick = () => {
      const next = (indexRef.current + 1) % count;
      const atLast = indexRef.current === count - 1;
      onIndexRef.current(next);
      timer = window.setTimeout(tick, atLast ? step + holdLastMs / speed : step);
    };
    timer = window.setTimeout(tick, step);
    return () => window.clearTimeout(timer);
  }, [playing, speed, count, holdLastMs]);

  if (count < 2) return null;

  const time = frames[Math.min(index, count - 1)];
  const label = new Date(time).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const aheadMin = isFuture ? Math.round((time - frames[live]) / 60_000) : 0;
  const tone = isLive ? "text-primary" : isFuture ? "text-violet-400" : "text-amber-400";
  const dot = isLive ? "bg-primary" : isFuture ? "bg-violet-400" : "bg-amber-400";

  return (
    <div
      className={`mt-2 rounded-lg border border-border/70 bg-card/70 px-2 py-1.5 backdrop-blur sm:rounded-xl sm:px-3 sm:py-2 ${className}`}
    >
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? t("map.timeline.pause") : t("map.timeline.play")}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground shadow-glow transition hover:brightness-110 sm:h-9 sm:w-9 sm:rounded-lg"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>

        <input
          type="range"
          min={0}
          max={count - 1}
          step={1}
          value={Math.min(index, count - 1)}
          aria-label={t("map.timeline.frameTime")}
          onChange={(e) => {
            setPlaying(false);
            onIndex(Number(e.target.value));
          }}
          className="h-2.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-primary sm:h-2"
        />

        <button
          type="button"
          onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
          aria-label={t("map.timeline.speed")}
          className="min-h-9 shrink-0 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground sm:min-h-0 sm:rounded-lg sm:px-2"
        >
          {speed}×
        </button>
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] sm:mt-1.5">
        <span
          className={`inline-flex items-center gap-1.5 font-medium ${tone}`}
          title={isFuture ? t("map.timeline.forecastNote") : undefined}
        >
          <span className={`inline-block h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${dot}`} />
          {isLive
            ? `${t("map.timeline.now")} · ${label}`
            : isFuture
              ? `${t("map.timeline.forecast")} +${aheadMin} min · ${label}`
              : `${t("map.timeline.history")} · ${label}`}
          {loading ? (
            <span className="text-muted-foreground">· {t("map.timeline.loading")}</span>
          ) : null}
        </span>
        {!isLive ? (
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              onIndex(live);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-muted-foreground hover:text-foreground sm:px-2 sm:py-1"
          >
            <SkipForward className="h-3 w-3" />
            {t("map.timeline.backToNow")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
