export const PRECIP_STEP_MS = 600_000;
export type PrecipRange = { from: string; to: string };
export type PrecipHistoryBounds = { oldest: string; newest: string };

export function bratislavaInput(iso: string): string {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Bratislava",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const p = (key: string) => parts.find((v) => v.type === key)?.value ?? "";
  return `${p("year")}-${p("month")}-${p("day")}T${p("hour")}:${p("minute")}`;
}

/** Explicit Slovak civil time, independent of the visitor's device time zone. */
export function parseBratislavaInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const local = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(local)) return null;
  const matches = [60, 120]
    .map((offset) => new Date(local - offset * 60_000).toISOString())
    .filter((iso) => bratislavaInput(iso) === value);
  return matches.length === 1 ? (matches[0] ?? null) : null;
}

export function validatePrecipRange(
  range: PrecipRange,
  bounds?: PrecipHistoryBounds,
  now = Date.now(),
): string | null {
  const start = Date.parse(range.from),
    end = Date.parse(range.to);
  if (![start, end].every(Number.isFinite)) return "Zadajte platný dátum a čas.";
  if (start % PRECIP_STEP_MS || end % PRECIP_STEP_MS)
    return "Čas musí byť po 10 minútach (napr. 21:10 alebo 21:20).";
  if (end <= start) return "Čas Do musí byť neskorší ako čas Od.";
  if (end - start > 48 * 3_600_000) return "Obdobie môže mať najviac 48 hodín.";
  if (end > now) return "Koniec obdobia nemôže byť v budúcnosti.";
  if (
    bounds &&
    (start < Date.parse(bounds.oldest) - PRECIP_STEP_MS || end > Date.parse(bounds.newest))
  )
    return "Zvolené obdobie je mimo dostupnej histórie meraní.";
  return null;
}

export function precipRangeLabel(range: PrecipRange): string {
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat("sk-SK", {
      timeZone: "Europe/Bratislava",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(iso));
  return `${fmt(range.from)} – ${fmt(range.to)} (čas SR)`;
}

export type RangeRainRow = {
  station_id: string;
  station_name: string;
  measured_at: string;
  rain: number | string | null;
  /** najsilnejší náraz za 10 minút z minútového archívu SHMÚ (m/s) */
  gust?: number | null;
};
/** End-stamped intervals: (from, to], one finite nonnegative value per 10-minute slot. */
export function sumPrecipRange(rows: RangeRainRow[], range: PrecipRange) {
  const start = Date.parse(range.from),
    end = Date.parse(range.to);
  const expected = (end - start) / PRECIP_STEP_MS;
  const groups = new Map<string, { name: string; slots: Map<number, number> }>();
  for (const row of rows) {
    const at = Date.parse(row.measured_at);
    if (!Number.isFinite(at) || at <= start || at > end || at % PRECIP_STEP_MS) continue;
    const group = groups.get(row.station_id) ?? {
      name: row.station_name,
      slots: new Map<number, number>(),
    };
    const rain = row.rain == null ? NaN : Number(row.rain);
    if (Number.isFinite(rain) && rain >= 0) group.slots.set(at, rain);
    groups.set(row.station_id, group);
  }
  const complete = [...groups]
    .filter(([, group]) => group.slots.size === expected)
    .map(([id, group]) => ({
      id,
      name: group.name,
      mm: Math.round([...group.slots.values()].reduce((a, b) => a + b, 0) * 100) / 100,
    }));
  return { complete, incomplete: groups.size - complete.length };
}
