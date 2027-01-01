type GustRow = {
  station_name: string;
  gust: number | string | null;
  measured_at: string | null;
};

/** Najsilnejší náraz z viacerých zdrojov; pri zhode ostáva skorší zdroj v poradí. */
export function strongestGust(
  rows: GustRow[],
): { name: string; value: number; time: string } | null {
  let best: { name: string; value: number; time: string } | null = null;
  for (const r of rows) {
    const value = Number(r.gust);
    if (r.gust == null || !r.measured_at || !Number.isFinite(value)) continue;
    if (!best || value > best.value) best = { name: r.station_name, value, time: r.measured_at };
  }
  return best;
}
