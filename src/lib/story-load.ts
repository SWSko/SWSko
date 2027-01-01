import { loadGeo } from "@/lib/geo-cache";
import { encodeStoryRadar } from "@/lib/story-radar";
import {
  buildStory,
  okresFinder,
  type StoryData,
  type StoryHour,
  type StoryKind,
  type StorySlot,
  type StoryStrike,
} from "@/lib/weather-story";

const HOUR = 3_600_000;

/** Spracuje položky súbežne, najviac `width` naraz. */
async function pool<T>(items: T[], width: number, work: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(width, items.length) }, async () => {
      while (next < items.length) await work(items[next++]!);
    }),
  );
}
const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function radarFrame(file: string, signal: AbortSignal): Promise<string> {
  const res = await fetch(`/api/public/radar/shmu/grid?f=${encodeURIComponent(file)}`, { signal });
  if (!res.ok) throw new Error(`radar ${res.status}`);
  const g = (await res.json()) as {
    cols: number;
    rows: number;
    lats: number[];
    lons: number[];
    dbz: string;
  };
  return encodeStoryRadar({ ...g, dbz: bytes(g.dbz) });
}

type Options = {
  kind: StoryKind;
  from: string;
  to: string;
  signal: AbortSignal;
  onProgress: (text: string) => void;
  hour: (start: number, strikes: boolean) => Promise<StoryHour>;
  radarFiles: (from: string, to: string) => Promise<{ file: string; time: string }[]>;
};

/** Načíta merania (a radar) a poskladá návrh príbehu. `missing` = chýbajúce radarové snímky, `gaps` = neúplné hodiny. */
export async function loadStory(
  o: Options,
): Promise<{ title: string; lead: string; data: StoryData; missing: number; gaps: number }> {
  const hours: number[] = [];
  for (let t = Math.floor(Date.parse(o.from) / HOUR) * HOUR; t < Date.parse(o.to); t += HOUR)
    hours.push(t);
  const slots: StorySlot[] = [];
  const strikes: StoryStrike[] = [];
  let done = 0;
  let gaps = 0;
  o.onProgress(`Načítavam merania: 0 / ${hours.length} hodín`);
  const geo = await loadGeo();
  await pool(hours, 4, async (start) => {
    let part = await o.hour(start, o.kind === "storm");
    for (let retry = 1; retry <= 2 && !part.complete; retry++) {
      await new Promise((r) => setTimeout(r, 1000 * retry));
      o.signal.throwIfAborted();
      part = await o.hour(start, o.kind === "storm");
    }
    o.signal.throwIfAborted();
    if (!part.complete) gaps++;
    slots.push(...part.slots);
    strikes.push(...part.strikes);
    o.onProgress(`Načítavam merania: ${++done} / ${hours.length} hodín`);
  });
  const story = buildStory({
    kind: o.kind,
    from: o.from,
    to: o.to,
    slots,
    strikes,
    okresOf: okresFinder(geo),
  });
  if (o.kind !== "storm" && o.kind !== "rain") return { ...story, missing: 0, gaps };

  o.onProgress("Načítavam radar…");
  // bez radaru je príbeh stále použiteľný
  const files = await o.radarFiles(o.from, o.to).catch(() => []);
  o.signal.throwIfAborted();
  const byTime = new Map(files.map((f) => [Date.parse(f.time), f.file]));
  const radar = story.data.times.map(() => "");
  let missing = 0;
  done = 0;
  await pool(
    story.data.times.map((t, i) => ({ file: byTime.get(Date.parse(t)), i })),
    4,
    async ({ file, i }) => {
      try {
        if (!file) throw new Error("chýba");
        radar[i] = await radarFrame(file, o.signal);
      } catch {
        o.signal.throwIfAborted();
        missing++;
      }
      o.onProgress(`Načítavam radar: ${++done} / ${radar.length}`);
    },
  );
  return { ...story, data: { ...story.data, radar }, missing, gaps };
}
