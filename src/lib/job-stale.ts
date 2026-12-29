/** Ako často úloha beží (min); po dvojnásobku bez spustenia je „nebeží“. Predvolene 30 min. */
const JOB_INTERVAL_MIN: Record<string, number> = {
  "hourly-facebook": 60,
  // spustí ju až čakajúce upozornenie, v pokojnom dni nebeží
  "push-queue": 24 * 60,
  "daily-max-facebook": 24 * 60,
  "night-min-facebook": 24 * 60,
  "station-records-rebuild": 24 * 60,
  "station-climate-import": 24 * 60,
  "station-extremes-backfill": 24 * 60,
  "temp-extremes-backfill": 24 * 60,
  "forecast-snapshot": 24 * 60,
  "forecast-evaluate": 24 * 60,
  "forecast-snapshot-openmeteo": 24 * 60,
};

/**
 * Zlyhala úloha tak, že to treba riešiť? Častým úlohám sa jeden neúspešný beh odpustí (ďalší príde
 * o chvíľu), pri hodinových a denných stačí jeden. `failures` sú časy neúspešných behov.
 */
export function isJobFailing(job: string, lastSeen: string | null, failures: string[]): boolean {
  if (!lastSeen) return false;
  const beat = Date.parse(lastSeen);
  const times = failures.map((f) => Date.parse(f));
  // tiché úspešné behy sa nezapisujú, no čas spustenia posunú
  if (!times.some((t) => t >= beat - 60_000)) return false;
  if ((JOB_INTERVAL_MIN[job] ?? 30) > 30) return true;
  return times.filter((t) => t >= beat - 35 * 60_000).length >= 2;
}

export function isJobStale(job: string, lastSeen: string | null, now = Date.now()): boolean {
  if (!lastSeen) return false;
  const interval = JOB_INTERVAL_MIN[job] ?? 30;
  return now - new Date(lastSeen).getTime() > 2 * interval * 60_000 + 10 * 60_000;
}
