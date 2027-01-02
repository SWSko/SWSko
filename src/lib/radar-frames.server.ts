/**
 * Zoznam radarových snímok pre /api/public/radar/<zdroj>/frames. Krátke zlyhanie zdroja sa
 * nesmie ukázať ako výpadok: skúsi sa znova, potom sa použije posledný dobrý zoznam
 * a prázdny výsledok sa nikdy neukladá do cache (server, prehliadač ani CDN).
 */
import { cached } from "@/lib/server-cache";

export type RadarFrame = { file: string; time: string };

/** Zdroje vydávajú snímky každých 5–10 minút; starší zoznam je podozrivý z čiastočného zlyhania. */
const FRESH_MS = 30 * 60_000;
/** Dlhšie už posledný dobrý zoznam nevydávame, vtedy ide o skutočný výpadok. */
const LAST_GOOD_MS = 60 * 60_000;

const lastGood = new Map<string, RadarFrame[]>();
const newest = (frames: RadarFrame[]) => Date.parse(frames.at(-1)?.time ?? "") || 0;

export async function loadRadarFrames(
  key: string,
  ttlMs: number,
  list: () => Promise<RadarFrame[]>,
): Promise<RadarFrame[]> {
  return cached(key, ttlMs, async () => {
    let best: RadarFrame[] = [];
    let error: unknown = new Error("žiadna snímka");
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const frames = await list();
        if (newest(frames) > newest(best)) best = frames;
        if (Date.now() - newest(best) < FRESH_MS) break;
      } catch (e) {
        error = e;
      }
    }
    const previous = lastGood.get(key) ?? [];
    if (newest(previous) > newest(best) && Date.now() - newest(previous) < LAST_GOOD_MS)
      return previous;
    if (!best.length) throw error; // chyba sa do cache neuloží
    lastGood.set(key, best);
    return best;
  });
}

export async function radarFramesResponse(
  key: string,
  ttlMs: number,
  list: () => Promise<RadarFrame[]>,
): Promise<Response> {
  try {
    const frames = await loadRadarFrames(key, ttlMs, list);
    return Response.json(
      { frames },
      {
        headers: {
          "cache-control": `public, max-age=${Math.round(ttlMs / 1000)}, stale-while-revalidate=30`,
        },
      },
    );
  } catch (e) {
    return Response.json(
      { frames: [], error: e instanceof Error ? e.message : "chyba" },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
