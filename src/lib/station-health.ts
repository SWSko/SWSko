import type { CountryCode } from "@/lib/countries";

/** Stav meraní staníc: čerstvosť posledného merania a úplnosť za 24 hodín. */
export type StationHealthRow = {
  country: CountryCode;
  station_id: string;
  station_name: string;
  last_at: string;
  n24: number;
  temp24: number;
};

export type HealthStatus = "ok" | "late" | "down";

/** Prahy podľa toho, ako často zdroj krajiny zverejňuje a my sťahujeme merania. */
export const HEALTH_RULES: Record<
  CountryCode,
  { freshMin: number; downMin: number; expected24: number }
> = {
  SK: { freshMin: 30, downMin: 90, expected24: 144 },
  CZ: { freshMin: 60, downMin: 180, expected24: 48 },
  AT: { freshMin: 60, downMin: 180, expected24: 48 },
  HU: { freshMin: 180, downMin: 360, expected24: 10 },
  PL: { freshMin: 180, downMin: 360, expected24: 22 },
};

export function stationStatus(country: CountryCode, lastAt: string, now: number): HealthStatus {
  const age = (now - Date.parse(lastAt)) / 60_000;
  const rule = HEALTH_RULES[country];
  return age <= rule.freshMin ? "ok" : age <= rule.downMin ? "late" : "down";
}

export type StationHealth = {
  id: string;
  name: string;
  status: HealthStatus;
  ageMin: number;
  /** podiel meraní za 24 h oproti očakávanému počtu, 0–100 */
  coverage: number;
  /** merania za 24 h, v ktorých chýbala teplota */
  missingTemp: number;
};

export type CountryHealth = {
  country: CountryCode;
  total: number;
  ok: number;
  late: number;
  down: number;
  newest: string | null;
  /** stanice z katalógu, ktoré za 48 h neposlali nič */
  silent: string[];
  problems: StationHealth[];
  /** fungujúce stanice s úplnosťou pod 80 % alebo chýbajúcou teplotou */
  incomplete: StationHealth[];
};

export function summarizeHealth(
  rows: StationHealthRow[],
  now: number,
  catalog: Partial<Record<CountryCode, { id: string; name: string }[]>> = {},
): CountryHealth[] {
  const order: CountryCode[] = ["SK", "CZ", "AT", "PL", "HU"];
  return order.map((country) => {
    const list = rows.filter((r) => r.country === country);
    const stations: StationHealth[] = list.map((r) => ({
      id: r.station_id,
      name: r.station_name,
      status: stationStatus(country, r.last_at, now),
      ageMin: Math.max(0, Math.round((now - Date.parse(r.last_at)) / 60_000)),
      coverage: Math.min(100, Math.round((r.n24 / HEALTH_RULES[country].expected24) * 100)),
      missingTemp: Math.max(0, r.n24 - r.temp24),
    }));
    const seen = new Set(list.map((r) => r.station_id));
    const count = (s: HealthStatus) => stations.filter((x) => x.status === s).length;
    const newest = list.reduce<string | null>(
      (best, r) => (!best || r.last_at > best ? r.last_at : best),
      null,
    );
    return {
      country,
      total: stations.length,
      ok: count("ok"),
      late: count("late"),
      down: count("down"),
      newest,
      silent: (catalog[country] ?? []).filter((s) => !seen.has(s.id)).map((s) => s.name),
      problems: stations.filter((s) => s.status !== "ok").sort((a, b) => b.ageMin - a.ageMin),
      incomplete: stations
        .filter((s) => s.status === "ok" && (s.coverage < 80 || s.missingTemp > 0))
        .sort((a, b) => a.coverage - b.coverage),
    };
  });
}
