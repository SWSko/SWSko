import { CHMI_STATIONS, type ChmiStation } from "@/lib/chmi-stations";
import type { StationReading } from "@/lib/station-types";

/**
 * Server-only čítanie 10-minútových meraní z open-data ČHMÚ.
 * Každá stanica má vlastný denný súbor, preto sťahujeme paralelne po dávkach.
 */
const BASE = "https://opendata.chmi.cz/meteorology/climate/now/data";

/** Merania staršie ako 3 hodiny už nepovažujeme za aktuálne. */
const MAX_AGE_MS = 3 * 60 * 60_000;

type Row = [string, string, string, number | null, string, number];

function dayFolder(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .replaceAll("-", "");
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Z hodnôt vyberie poslednú (časovo najnovšiu) hodnotu danej veličiny. */
function latest(rows: Row[], element: string): { value: number; at: string } | null {
  let best: { value: number; at: string } | null = null;
  for (const r of rows) {
    if (r[1] !== element) continue;
    const value = num(r[3]);
    if (value == null) continue;
    if (!best || r[2] > best.at) best = { value, at: r[2] };
  }
  return best;
}

async function fetchStationDay(
  station: ChmiStation,
  folder: string,
  signal?: AbortSignal,
): Promise<Row[] | null> {
  try {
    const res = await fetch(`${BASE}/10m-${station.id}-${folder}.json`, { signal });
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      data?: { data?: { values?: Row[] } };
    };
    return payload.data?.data?.values ?? null;
  } catch {
    return null;
  }
}

function toReading(station: ChmiStation, rows: Row[]): StationReading | null {
  const t = latest(rows, "T");
  if (!t) return null;
  if (t.value < -60 || t.value > 55) return null;

  const obs = new Date(t.at);
  if (!Number.isFinite(obs.getTime())) return null;
  if (Date.now() - obs.getTime() > MAX_AGE_MS) return null;

  const wind = latest(rows, "F") ?? latest(rows, "Fprum");
  const gust = latest(rows, "Fmax");
  const dir = latest(rows, "D") ?? latest(rows, "Dprum");
  const hum = latest(rows, "H");
  const pres = latest(rows, "P");
  const rain = latest(rows, "SRA10M");

  return {
    id: station.id,
    name: station.name,
    temp: t.value,
    obsTime: obs.toISOString(),
    lat: station.lat,
    lon: station.lon,
    alt: station.elev,
    source: "ČHMÚ",
    humidity: hum?.value ?? null,
    wind: wind?.value ?? null,
    gust: gust?.value ?? null,
    windDir: dir?.value ?? null,
    pressure: pres?.value ?? null,
    rain: rain?.value ?? null,
  };
}

/** Sťahovanie po dávkach, aby sme nezahltili sieť ani pamäť workera. */
async function inBatches<T, R>(
  items: T[],
  size: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  }
  return out;
}

/** Aktuálne merania vybraných českých staníc (jedna až dve na okres). */
export async function fetchChmiReadings(): Promise<StationReading[]> {
  const today = dayFolder();
  const yesterday = dayFolder(-1);

  const results = await inBatches(CHMI_STATIONS, 12, async (station) => {
    const rows =
      (await fetchStationDay(station, today)) ?? (await fetchStationDay(station, yesterday));
    if (!rows?.length) return null;
    return toReading(station, rows);
  });

  return results.filter((r): r is StationReading => r !== null);
}
