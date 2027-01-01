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
/** Doplní merania z ďalšieho pokusu: silnejší náraz, krajnejšia teplota, vyšší úhrn. */
function mergeSlots(slots: StorySlot[], more: StorySlot[]) {
  const known = new Map(slots.map((s) => [`${s.id}|${s.at}`, s]));
  const far = <T extends [number, number] | null>(a: T, b: T, sign: 1 | -1) =>
    !a ? b : !b ? a : (b[0] - a[0]) * sign > 0 ? b : a;
  for (const b of more) {
    const a = known.get(`${b.id}|${b.at}`);
    if (!a) {
      slots.push(b);
      continue;
    }
    a.gust = far(a.gust, b.gust, 1);
    a.max = far(a.max, b.max, 1);
    a.min = far(a.min, b.min, -1);
    a.temp = b.temp ?? a.temp;
    a.rain = a.rain == null ? b.rain : b.rain == null ? a.rain : Math.max(a.rain, b.rain);
  }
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
  const incomplete: number[] = [];
  o.onProgress(`Načítavam merania: 0 / ${hours.length} hodín`);
  const geo = await loadGeo();
  // po jednej hodine: rýchlejšie sťahovanie SHMÚ na čas odmietne (aj verejnému radaru)
  await pool(hours, 1, async (start) => {
    const part = await o.hour(start, o.kind === "storm");
    o.signal.throwIfAborted();
    if (!part.complete) incomplete.push(start);
    slots.push(...part.slots);
    strikes.push(...part.strikes);
    o.onProgress(`Načítavam merania: ${++done} / ${hours.length} hodín`);
  });
  // neúplné hodiny sa dočítajú na konci s prestávkami
  let gaps = 0;
  for (const [i, start] of incomplete.entries()) {
    o.onProgress(`Dočítavam chýbajúce merania: ${i + 1} / ${incomplete.length}`);
    let complete = false;
    // po hodine, ktorá sa ani opakovane nenačítala, sa už ďalšie neskúšajú
    for (let attempt = 1; attempt <= 3 && !complete && !gaps; attempt++) {
      await new Promise((r) => setTimeout(r, 4000 * attempt));
      o.signal.throwIfAborted();
      const part = await o.hour(start, false);
      // neúplné pokusy sa dopĺňajú: z každej desaťminútovky ostane to úplnejšie
      mergeSlots(slots, part.slots);
      complete = part.complete;
    }
    if (!complete) gaps++;
  }
  o.signal.throwIfAborted();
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
