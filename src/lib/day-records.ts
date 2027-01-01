import { isMountainStation } from "@/lib/shmu-stations";

type GustRow = {
  station_name: string;
  gust: number | string | null;
  measured_at: string | null;
};

export type GustRecord = { name: string; value: number; time: string };
export type GustRecords = { all: GustRecord | null; low: GustRecord | null };

/** Najsilnejší náraz z viacerých zdrojov; pri zhode ostáva skorší zdroj v poradí. */
export function strongestGust(rows: GustRow[]): GustRecord | null {
  let best: GustRecord | null = null;
  for (const r of rows) {
    const value = Number(r.gust);
    if (r.gust == null || !r.measured_at || !Number.isFinite(value)) continue;
    if (!best || value > best.value) best = { name: r.station_name, value, time: r.measured_at };
  }
  return best;
}

/** Najsilnejší náraz celkovo a zvlášť mimo horských staníc, kde fúka takmer stále. */
export const gustRecords = (rows: GustRow[]): GustRecords => ({
  all: strongestGust(rows),
  low: strongestGust(rows.filter((r) => !isMountainStation(r.station_name))),
});
