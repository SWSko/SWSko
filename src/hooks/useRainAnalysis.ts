import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  analyseRain,
  HOUR,
  isEmptyHour,
  lastRainHour,
  MIN_GAUGES,
  RAIN_HOURS,
  type RainAnalysis,
  type RainHour,
} from "@/lib/rain-analysis";

export type RainDay = RainAnalysis & { from: number; to: number };

/** Hotové hodiny sa už nemenia, pri obnovení sa sťahuje len nová. */
const done = new Map<number, RainHour>();

async function loadHour(end: number, signal: AbortSignal): Promise<RainHour> {
  const hit = done.get(end);
  if (hit) return hit;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`/api/public/rain-analysis/hour?v=2&t=${end}`, { signal });
    if (res.ok) {
      const hour = (await res.json()) as RainHour;
      if (hour.radar && hour.gauges.length >= MIN_GAUGES) done.set(end, hour);
      return hour;
    }
    if (attempt === 2) throw new Error("Údaje SHMÚ sú dočasne nedostupné.");
  }
}

const analyse = (hours: RainHour[]): RainDay => ({
  ...analyseRain(hours),
  from: hours[0]!.end - HOUR,
  to: hours.at(-1)!.end,
});

/** Posledný deň z hotového súboru, aby sa pri čakaní na novú hodinu nerátal znova. */
let ready: RainDay | null = null;

/** Všetkých 24 hodín naraz; null, ak súbor ešte nie je pripravený. */
async function loadReadyDay(end: number, signal: AbortSignal): Promise<RainDay | null> {
  if (ready?.to === end) return ready;
  const hours = await fetch(`/api/public/rain-analysis/day?v=2&t=${end}`, { signal })
    .then((res) => (res.status === 200 ? (res.json() as Promise<RainHour[]>) : null))
    .catch((e: unknown) => {
      if (signal.aborted) throw e;
      return null;
    });
  return hours?.length === RAIN_HOURS ? (ready = analyse(hours)) : null;
}

async function loadDay(signal: AbortSignal, onProgress: (n: number) => void): Promise<RainDay> {
  let to = lastRainHour();
  // kým sa pripravuje nová hodina, ukáže sa hneď úhrn o hodinu starší
  const day = (await loadReadyDay(to, signal)) ?? (await loadReadyDay(to - HOUR, signal));
  if (day) return day;
  const hours = new Map<number, RainHour>();
  const load = async (end: number) => {
    const hour = await loadHour(end, signal).catch((e): RainHour => {
      if (signal.aborted) throw e;
      return { end, radar: null, gauges: [] };
    });
    hours.set(end, hour);
    onProgress(Math.min(RAIN_HOURS, hours.size));
  };
  const queue = Array.from({ length: RAIN_HOURS }, (_, i) => to - i * HOUR);
  const worker = async () => {
    for (let end = queue.shift(); end; end = queue.shift()) await load(end);
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  // SHMÚ niekedy zverejní poslednú hodinu neskôr, vtedy úhrn končí o hodinu skôr
  if (!hours.get(to)!.radar) {
    await load(to - RAIN_HOURS * HOUR);
    to -= HOUR;
  }
  const ends = Array.from({ length: RAIN_HOURS }, (_, i) => to - (RAIN_HOURS - 1 - i) * HOUR);
  const list = ends.map((end) => hours.get(end)!);
  // neúplný úhrn by vyzeral ako hotový, len s menším číslom; načítané hodiny ostávajú na ďalší pokus
  const empty = list.filter(isEmptyHour).length;
  if (empty)
    throw new Error(
      `SHMÚ teraz neposiela údaje za ${empty} z ${RAIN_HOURS} hodín. Skús to o chvíľu.`,
    );
  for (const end of done.keys()) if (end < ends[0]!) done.delete(end);
  // prehliadač stihne vykresliť priebeh skôr, než sa začne počítať
  await new Promise((r) => setTimeout(r));
  return analyse(list);
}

/** Analýza zrážok za posledných 24 celých hodín; sama sa obnoví, keď pribudne ďalšia. */
export function useRainAnalysis() {
  const [end, setEnd] = useState(lastRainHour);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setEnd(lastRainHour()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const query = useQuery({
    queryKey: ["rain-analysis", end],
    queryFn: ({ signal }) => {
      setProgress(0);
      return loadDay(signal, setProgress);
    },
    placeholderData: (previous) => previous,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    // chýbajúce hodiny a novšia hodina sa skúšajú znova; ostatné sú už uložené
    refetchInterval: (q) => {
      const data = q.state.data;
      return data && (data.missing.length || data.to < lastRainHour()) ? 2 * 60_000 : false;
    },
    refetchOnWindowFocus: false,
    retry: 1,
  });
  return { ...query, progress };
}
