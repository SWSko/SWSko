import * as hdf5 from "jsfive";
import { HOUR, lastRainHour, MIN_GAUGES, RAIN_HOURS, type RainHour } from "@/lib/rain-analysis";
import { encodeRain, shrinkRadar } from "@/lib/rain-grid";
import { isStored, radarPublicUrl, storeRadarFile } from "@/lib/radar-store.server";
import { cached } from "@/lib/server-cache";
import { fetchPrecipPage } from "@/lib/shmu-precip-sums.server";
import { fetchOpen, SHMU_RADAR_BASE } from "@/lib/shmu-radar.server";

const stamp = (ms: number) => new Date(ms).toISOString().replace(/\D/g, "").slice(0, 14);
/** „v2“ = verzia výpočtu: pri zmene mriežky ju zvýš, inak ostanú staré súbory. */
const keyOf = (end: number) => `qpe/${stamp(end).slice(0, 8)}/${stamp(end).slice(8, 10)}_v2.json`;
const dayKeyOf = (end: number) => keyOf(end).replace("_v2", "_den_v2");

/** Radarový úhrn za hodinu (produkt `pac01`, mm); null = SHMÚ ho nezverejnil. */
async function fetchRadarHour(end: number): Promise<string | null> {
  const s = stamp(end);
  const url = `${SHMU_RADAR_BASE}/pac01/${s.slice(0, 8)}/T_PASV22_C_LZIB_${s}.hdf`;
  const res = await fetchOpen(url, 25_000);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`SHMÚ radar: HTTP ${res.status}`);
  const file = new hdf5.File(await res.arrayBuffer(), "r");
  const data = file.get("dataset1/data1/data") as unknown as {
    shape: number[];
    value: ArrayLike<number>;
  } | null;
  const grid = data && shrinkRadar(data.value, data.shape[1]!, data.shape[0]!);
  if (!grid) throw new Error("SHMÚ radar: neznámy formát úhrnu");
  return encodeRain(grid);
}

/** Hodinové úhrny všetkých zrážkomerov SHMÚ; stanice bez údaja chýbajú. */
async function fetchGauges(end: number): Promise<RainHour["gauges"]> {
  const stations = await fetchPrecipPage(1, end, AbortSignal.timeout(15_000)).catch(() => null);
  return (stations ?? []).map((s) => [s.id, s.lat, s.lon, s.mm]);
}

/** Adresa hotovej hodiny v úložisku, alebo jej práve vypočítané údaje. */
export async function rainHour(
  end: number,
): Promise<{ url: string } | { hour: RainHour; final: boolean }> {
  const key = keyOf(end);
  if (await isStored(key)) return { url: radarPublicUrl(key) };
  return cached(`rain-hour:${end}`, 60_000, async () => {
    const [radar, gauges] = await Promise.all([
      // bez radaru ostanú aspoň zrážkomery; hodina sa vtedy neuloží a skúsi sa znova
      fetchRadarHour(end).catch((e) => {
        console.error("rain-analysis radar", e);
        return null;
      }),
      fetchGauges(end),
    ]);
    if (!radar && !gauges.length) throw new Error("SHMÚ neposiela údaje");
    const hour: RainHour = { end, radar, gauges };
    const final = radar != null && gauges.length >= MIN_GAUGES;
    if (final)
      await storeRadarFile(
        key,
        new TextEncoder().encode(JSON.stringify(hour)),
        "application/json",
      ).catch(() => {});
    return { hour, final };
  });
}

/** Spojí 24 uložených hodín do jedného súboru; null, ak ešte niektorá chýba. */
async function buildDay(end: number): Promise<string | null> {
  const key = dayKeyOf(end);
  if (await isStored(key)) return radarPublicUrl(key);
  const stored = async (i: number) => {
    const res = await fetch(radarPublicUrl(keyOf(end - i * HOUR)), {
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? res.text() : null;
  };
  // najčastejšie chýba najnovšia hodina, vtedy netreba sťahovať ostatné
  const newest = await stored(0);
  if (!newest) return null;
  const older = await Promise.all(Array.from({ length: RAIN_HOURS - 1 }, (_, i) => stored(i + 1)));
  if (older.includes(null)) return null;
  const json = `[${[newest, ...older].reverse().join(",")}]`;
  await storeRadarFile(key, new TextEncoder().encode(json), "application/json");
  return radarPublicUrl(key);
}
/** Adresa súboru so všetkými 24 hodinami, aby prehliadač nesťahoval každú zvlášť. */
export const rainDay = (end: number) => cached(`rain-day:${end}`, 60_000, () => buildDay(end));

/** Pravidelná úloha: dopredu pripraví najviac dve chýbajúce hodiny a súbor za celý deň, aby návštevník nečakal. */
export async function warmRainHours(): Promise<number> {
  const last = lastRainHour();
  let made = 0;
  for (let i = 0; i < RAIN_HOURS && made < 2; i++) {
    const result = await rainHour(last - i * HOUR);
    if (!("url" in result)) made++;
  }
  await buildDay(last).catch((e: unknown) => console.error("rain-analysis day", e));
  return made;
}
