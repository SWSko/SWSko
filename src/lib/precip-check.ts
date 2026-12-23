/**
 * Kontrola 24-hodinových úhrnov SHMÚ. SHMÚ do nich sčíta len hodiny, ktoré od stanice
 * prišli – po výpadku je preto úhrn nízky, hoci vyzerá ako úplný.
 */
export type CheckableStation = { id: string; name: string; lat: number; lon: number; mm: number };

/** Stanica s viac chýbajúcimi hodinami sa na 24 h mape nezobrazí. */
export const MAX_MISSING_HOURS = 2;

/**
 * `hours` = pre každú hodinu id staníc, ktoré ju nahlásili; null = hodinu sa nepodarilo
 * overiť (tá sa nikomu nepočíta ako chýbajúca).
 */
export function dropIncompleteStations<T extends CheckableStation>(
  stations: T[],
  hours: Array<ReadonlySet<string> | null>,
): { stations: T[]; dropped: Array<{ name: string; missing: number }>; checked: number } {
  // takmer prázdna hodina = SHMÚ ju ešte nezverejnil, nie výpadok všetkých staníc
  const valid = hours.filter((h): h is ReadonlySet<string> => !!h && h.size * 2 >= stations.length);
  const kept: T[] = [];
  const dropped: Array<{ name: string; missing: number }> = [];
  for (const s of stations) {
    const missing = valid.reduce((n, h) => n + (h.has(s.id) ? 0 : 1), 0);
    if (missing > MAX_MISSING_HOURS) dropped.push({ name: s.name, missing });
    else kept.push(s);
  }
  return { stations: kept, dropped, checked: valid.length };
}

export type PrecipReview = { id: string; name: string; mm: number; around: number };

/**
 * Stanice výrazne mimo okolia (medián 6 najbližších do 30 km). Len upozorní – rozdiel
 * môže byť skutočný (hrebene, závetrie, búrky), o vynechaní rozhodne človek.
 */
export function stationsToReview(stations: CheckableStation[]): PrecipReview[] {
  return stations
    .flatMap((s) => {
      const near = stations
        .filter((o) => o !== s)
        .map((o) => ({
          km: Math.hypot(
            (o.lat - s.lat) * 111,
            (o.lon - s.lon) * 111 * Math.cos((s.lat * Math.PI) / 180),
          ),
          mm: o.mm,
        }))
        .filter((o) => o.km <= 30)
        .sort((a, b) => a.km - b.km)
        .slice(0, 6)
        .map((o) => o.mm)
        .sort((a, b) => a - b);
      if (near.length < 4) return [];
      const mid = near.length / 2;
      const around = ((near[Math.ceil(mid) - 1] ?? 0) + (near[Math.floor(mid)] ?? 0)) / 2;
      const low = s.mm < around * 0.55 && around - s.mm >= 5;
      const high = s.mm > around * 2 && s.mm - around >= 10;
      return low || high
        ? [{ id: s.id, name: s.name, mm: s.mm, around: Math.round(around * 10) / 10 }]
        : [];
    })
    .sort((a, b) => Math.abs(b.mm - b.around) - Math.abs(a.mm - a.around));
}
