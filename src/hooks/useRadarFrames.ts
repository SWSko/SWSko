import { useCallback, useEffect, useRef, useState } from "react";
import { fetchRadarFrames, type RadarFrame } from "@/lib/radar-frames";

/** Po neúspechu skúšame ďalej sami, návštevník nemusí obnovovať stránku. */
const RETRY_MS = 20_000;
/** Keď sa obnova nedarí, dovtedy sa ukazujú posledné načítané snímky bez hlásenia výpadku. */
const KEEP_MS = 30 * 60_000;

const age = (frames: RadarFrame[]) => Date.now() - (Date.parse(frames.at(-1)?.time ?? "") || 0);

/** Zoznam snímok s automatickou obnovou; `failed` platí, až keď zlyhali všetky pokusy a nie je čo ukázať. */
export function useRadarFrames(url: string, limit: number, refreshMs: number) {
  const [state, setState] = useState<{ url: string; frames: RadarFrame[] }>({ url, frames: [] });
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const runRef = useRef<() => void>(() => {});

  useEffect(() => {
    let timer = 0;
    let lastOk = 0;
    let current: AbortController | null = null;
    const run = async () => {
      window.clearTimeout(timer);
      current?.abort();
      const mine = (current = new AbortController());
      setLoading(true);
      let ok = false;
      try {
        const frames = (await fetchRadarFrames(url, { signal: mine.signal })).slice(-limit);
        if (mine.signal.aborted) return;
        ok = true;
        lastOk = Date.now();
        setState((s) =>
          s.url === url && s.frames.map((f) => f.file).join() === frames.map((f) => f.file).join()
            ? s
            : { url, frames },
        );
        setIndex(frames.length - 1);
      } catch {
        if (mine.signal.aborted) return;
      }
      setError(!ok);
      setLoading(false);
      timer = window.setTimeout(run, ok ? refreshMs : RETRY_MS);
    };
    runRef.current = () => void run();
    // po návrate na kartu alebo po obnovení siete nečakáme na ďalší interval
    const wake = () => {
      if (document.visibilityState === "visible" && Date.now() - lastOk > refreshMs) void run();
    };
    const online = () => void run();
    void run();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", online);
    return () => {
      window.clearTimeout(timer);
      current?.abort();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", online);
    };
  }, [url, limit, refreshMs]);

  // snímky iného produktu ostanú len do načítania nových, pri chybe by klamali
  const usable = state.url === url || !error;
  const frames = usable ? state.frames : EMPTY;
  return {
    frames,
    index,
    setIndex,
    loading,
    failed: error && (!frames.length || age(frames) > KEEP_MS),
    reload: useCallback(() => runRef.current(), []),
  };
}
const EMPTY: RadarFrame[] = [];

/**
 * Stiahne obrázky snímok vopred (najnovší prvý). Zlyhaný obrázok sa skúša znova, inak by
 * prázdna mapa vyzerala ako počasie bez zrážok. `shown` je najbližší snímok, ktorý už máme.
 */
export function useRadarImages(
  frames: RadarFrame[],
  index: number,
  urlOf: (file: string) => string,
  parallel = 2,
) {
  const [loaded, setLoaded] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const doneRef = useRef<Record<string, string>>({});
  const urlRef = useRef(urlOf);
  urlRef.current = urlOf;

  useEffect(() => {
    if (!frames.length) return;
    let cancel = false;
    let timer = 0;
    // staré snímky netreba držať
    doneRef.current = Object.fromEntries(
      frames.flatMap((f) => (doneRef.current[f.file] ? [[f.file, doneRef.current[f.file]!]] : [])),
    );
    setLoaded(doneRef.current);
    let round = 0;

    const fetchOne = (file: string, attempt: number): Promise<void> =>
      new Promise((resolve) => {
        const n = round * 10 + attempt;
        const url = `${urlRef.current(file)}${n ? `&r=${n}` : ""}`;
        const img = new Image();
        const finish = (ok: boolean) => {
          window.clearTimeout(limit);
          img.onload = img.onerror = null;
          if (cancel) return resolve();
          if (ok) {
            doneRef.current = { ...doneRef.current, [file]: url };
            setLoaded(doneRef.current);
            setFailed(false);
            return resolve();
          }
          if (attempt >= 3) return resolve();
          window.setTimeout(
            () => (cancel ? resolve() : void fetchOne(file, attempt + 1).then(resolve)),
            1500 * (attempt + 1),
          );
        };
        const limit = window.setTimeout(() => finish(false), 30_000);
        img.onload = () => finish(true);
        img.onerror = () => finish(false);
        img.src = url;
      });

    const run = async () => {
      const queue = frames.map((f) => f.file).filter((f) => !doneRef.current[f]);
      const worker = async () => {
        while (!cancel && queue.length) await fetchOne(queue.pop()!, 0);
      };
      await Promise.all(Array.from({ length: parallel }, worker));
      if (cancel) return;
      setFailed(!Object.keys(doneRef.current).length);
      if (frames.some((f) => !doneRef.current[f.file])) {
        round++;
        timer = window.setTimeout(() => void run(), RETRY_MS);
      }
    };
    void run();
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
  }, [frames, parallel]);

  const wanted = Math.min(index, frames.length - 1);
  let shown = wanted;
  while (shown > 0 && !loaded[frames[shown]!.file]) shown--;
  if (shown >= 0 && frames[shown] && !loaded[frames[shown]!.file])
    shown = Math.max(
      wanted,
      frames.findIndex((f) => loaded[f.file]),
    );
  return { loaded, ready: frames.filter((f) => loaded[f.file]).length, failed, shown };
}
