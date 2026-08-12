import { useEffect, useRef, useState } from "react";
import { Pause, Play, SkipForward } from "lucide-react";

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
}: {
  /** časy snímkov v ms, vzostupne (posledný = najnovší) */
  frames: number[];
  index: number;
  onIndex: (i: number) => void;
  loading?: boolean;
  className?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const onIndexRef = useRef(onIndex);
  onIndexRef.current = onIndex;
  const indexRef = useRef(index);
  indexRef.current = index;
  const count = frames.length;
  const isLive = index >= count - 1;

  useEffect(() => {
    if (!playing || count < 2) return;
    const step = 900 / speed;
    const t = window.setInterval(() => {
      onIndexRef.current((indexRef.current + 1) % count);
    }, step);
    return () => window.clearInterval(t);
  }, [playing, speed, count]);

  if (count < 2) return null;

  const time = frames[Math.min(index, count - 1)];
  const label = new Date(time).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div
      className={`mt-2 rounded-xl border border-border/70 bg-card/70 px-3 py-2 backdrop-blur ${className}`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pozastaviť prehrávanie" : "Prehrať časovú os"}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground shadow-glow transition hover:brightness-110"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>

        <input
          type="range"
          min={0}
          max={count - 1}
          step={1}
          value={Math.min(index, count - 1)}
          aria-label="Čas snímku"
          onChange={(e) => {
            setPlaying(false);
            onIndex(Number(e.target.value));
          }}
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-muted accent-primary"
        />

        <button
          type="button"
          onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
          aria-label="Rýchlosť prehrávania"
          className="shrink-0 rounded-lg border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
        >
          {speed}×
        </button>
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
        <span
          className={
            isLive
              ? "inline-flex items-center gap-1.5 font-medium text-primary"
              : "inline-flex items-center gap-1.5 font-medium text-amber-400"
          }
        >
          <span
            className={`inline-block h-2 w-2 rounded-full ${isLive ? "bg-primary" : "bg-amber-400"}`}
          />
          {isLive ? `Teraz · ${label}` : `História · ${label}`}
          {loading ? <span className="text-muted-foreground">· načítava sa…</span> : null}
        </span>
        {!isLive ? (
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              onIndex(count - 1);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-muted-foreground hover:text-foreground"
          >
            <SkipForward className="h-3 w-3" />
            Späť na teraz
          </button>
        ) : null}
      </div>
    </div>
  );
}
