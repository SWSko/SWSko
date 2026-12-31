/** Načítanie zoznamu radarových snímok v prehliadači; krátke zlyhanie siete či servera prekoná samo. */
export type RadarFrame = { file: string; time: string };

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done);
  });

/** Vyhodí chybu, až keď zlyhajú všetky pokusy; prázdny zoznam je tiež zlyhanie. */
export async function fetchRadarFrames(
  url: string,
  options: { signal?: AbortSignal; retryDelays?: number[]; timeoutMs?: number } = {},
): Promise<RadarFrame[]> {
  const { signal, retryDelays = [1000, 3000, 6000], timeoutMs = 15_000 } = options;
  for (let attempt = 0; ; attempt++) {
    const request = new AbortController();
    const abort = () => request.abort();
    signal?.addEventListener("abort", abort);
    const timer = setTimeout(abort, timeoutMs);
    try {
      const res = await fetch(url, {
        signal: request.signal,
        // opakovaný pokus nesmie dostať tú istú chybnú odpoveď z pamäte prehliadača
        cache: attempt ? "reload" : "default",
      });
      const data = (await res.json()) as { frames?: RadarFrame[] };
      if (res.ok && data.frames?.length) return data.frames;
      throw new Error(`Radar: ${res.status}, bez snímok`);
    } catch (e) {
      if (signal?.aborted || attempt >= retryDelays.length) throw e;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    }
    await wait(retryDelays[attempt]!, signal);
    signal?.throwIfAborted();
  }
}
