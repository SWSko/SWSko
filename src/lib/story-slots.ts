import type { RainMinute } from "@/lib/shmu-rain-archive";
import { isPlausibleTemp, SHMU_STATION_MAP } from "@/lib/shmu-stations";
import { STORY_SLOT, type StorySlot } from "@/lib/weather-story";

/** Silnejší náraz na Slovensku nikdy nenamerali; ide o chybu prístroja. */
const MAX_GUST_MS = 80;
/** Viac ako 15 mm za minútu je chyba zrážkomera. */
const MAX_RAIN_MIN = 15;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Minútové merania SHMÚ zhustí na desaťminútovky (od, do]; zachová presný čas extrémov. */
export function storySlots(minutes: RainMinute[], from: number, to: number): StorySlot[] {
  const slots = new Map<string, StorySlot & { last: number }>();
  const seen = new Set<string>();
  for (const row of minutes) {
    const station = row.ind_kli == null ? undefined : SHMU_STATION_MAP[row.ind_kli];
    if (!station || !row.minuta) continue;
    const at = Date.parse(`${row.minuta.replace(/Z$/, "")}Z`);
    if (!Number.isFinite(at) || at <= from || at > to) continue;
    const id = `shmu-${row.ind_kli}`;
    // súbory sa prekrývajú, tá istá minúta sa nesmie započítať dvakrát
    if (seen.has(`${id}|${at}`)) continue;
    seen.add(`${id}|${at}`);
    const end = Math.ceil(at / STORY_SLOT) * STORY_SLOT;
    const key = `${id}|${end}`;
    let slot = slots.get(key);
    if (!slot) {
      slot = { id, at: end, gust: null, min: null, max: null, temp: null, rain: null, last: 0 };
      slots.set(key, slot);
    }
    const g = row.vie_max_rych;
    if (finite(g) && g >= 0 && g <= MAX_GUST_MS && (!slot.gust || g > slot.gust[0]))
      slot.gust = [g, at];
    const r = row.zra_uhrn;
    if (finite(r) && r >= 0 && r <= MAX_RAIN_MIN)
      slot.rain = Math.round(((slot.rain ?? 0) + r) * 100) / 100;
    const t = row.t;
    if (finite(t) && isPlausibleTemp(t, station.name)) {
      if (!slot.min || t < slot.min[0]) slot.min = [t, at];
      if (!slot.max || t > slot.max[0]) slot.max = [t, at];
      if (at > slot.last) {
        slot.last = at;
        slot.temp = t;
      }
    }
  }
  return [...slots.values()].map(({ last: _last, ...slot }) => slot);
}
