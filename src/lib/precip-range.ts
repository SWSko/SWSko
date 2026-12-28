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

const OFFICIAL_HOURS = [1, 3, 6, 12, 24];
/** Dĺžka obdobia, ak preň SHMÚ zverejňuje oficiálny úhrn (koniec v celú hodinu). */
export function officialPrecipHours(range: PrecipRange): number | null {
  const end = Date.parse(range.to);
  const hours = (end - Date.parse(range.from)) / 3_600_000;
  return end % 3_600_000 === 0 && OFFICIAL_HOURS.includes(hours) ? hours : null;
}

/** Overí, že stránka SHMÚ naozaj patrí k žiadanému obdobiu. */
export function isOfficialPrecipLabel(label: string | null, hours: number, to: string): boolean {
  const m = label?.match(/za (\d+) hod\..*?(\d+)\.(\d+)\.(\d{4}) (\d+):(\d+)/);
  if (!m) return false;
  const pad = (value: string | undefined) => (value ?? "").padStart(2, "0");
  const [, h, day, month, year, hour, minute] = m;
  return (
    Number(h) === hours &&
    `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}` === bratislavaInput(to)
  );
}

export type RangeRainRow = {
  station_id: string;
  station_name: string;
  measured_at: string;
  rain: number | string | null;
  /** najsilnejší náraz za 10 minút z minútového archívu SHMÚ (m/s) */
  gust?: number | null;
  /** posledné meranie v desaťminútovke z toho istého archívu (vietor v m/s) */
  obs?: {
    temp: number;
    wind: number | null;
    wind_dir: number | null;
    humidity: number | null;
    pressure: number | null;
  };
  /** počet nameraných minút v desaťminútovke; bez údaja platí za úplnú */
  minutes?: number;
};
/** Najviac 1 % chýbajúcich minút (vždy aspoň jedna) – pri 24 h je to 14 minút. */
export function maxMissingMinutes(range: PrecipRange): number {
  const total = (Date.parse(range.to) - Date.parse(range.from)) / 60_000;
  return Math.max(1, Math.floor(total * 0.01));
}
/**
 * Úhrn pre mapu a obrázok: na rozdiel od `sumPrecipRange` znesie pár chýbajúcich
 * minút. Tie sa nedopočítavajú, úhrn je preto najviac o ne nižší.
 */
export function sumPrecipRangeTolerant(rows: RangeRainRow[], range: PrecipRange) {
  const start = Date.parse(range.from),
    end = Date.parse(range.to);
  const needed = (end - start) / 60_000 - maxMissingMinutes(range);
  const groups = new Map<
    string,
    { name: string; slots: Map<number, { rain: number; minutes: number }> }
  >();
  for (const row of rows) {
    const at = Date.parse(row.measured_at);
    if (!Number.isFinite(at) || at <= start || at > end || at % PRECIP_STEP_MS) continue;
    const group = groups.get(row.station_id) ?? { name: row.station_name, slots: new Map() };
    const rain = row.rain == null ? NaN : Number(row.rain);
    if (Number.isFinite(rain) && rain >= 0)
      group.slots.set(at, { rain, minutes: row.minutes ?? 10 });
    groups.set(row.station_id, group);
  }
  const complete = [...groups].flatMap(([id, group]) => {
    const slots = [...group.slots.values()];
    if (slots.reduce((sum, slot) => sum + slot.minutes, 0) < needed) return [];
    const mm = Math.round(slots.reduce((sum, slot) => sum + slot.rain, 0) * 100) / 100;
    return [{ id, name: group.name, mm }];
  });
  return { complete, incomplete: groups.size - complete.length };
}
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
