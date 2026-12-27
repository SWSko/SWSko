/** Obdobie zobrazených hlásení: 0 = práve platné, inak všetky za posledných N hodín. */
export const REPORT_PERIODS = [0, 3, 6, 12] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

/** „za posledné 3 hodiny“, „za posledných 6 hodín“ */
export const periodText = (h: ReportPeriod): string =>
  h === 0
    ? "za posledných 45 minút"
    : h === 3
      ? "za posledné 3 hodiny"
      : `za posledných ${h} hodín`;

export function reportsInPeriod<T extends { created_at: string }>(
  list: T[],
  hours: number,
  now: number,
): T[] {
  const since = now - hours * 3_600_000;
  return list.filter((r) => new Date(r.created_at).getTime() >= since);
}
