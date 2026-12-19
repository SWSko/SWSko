import type { RadarDrift } from "@/lib/radar-motion";

/** Kroky extrapolácie radaru v minútach (odhad, nie meranie). */
export const NOWCAST_STEPS = [15, 30, 45, 60] as const;

/** Najvyššia rýchlosť posunu, ktorej ešte veríme (km/h) — vyššie je skôr chyba odhadu. */
const MAX_SPEED_KMH = 120;

export type NowcastOffset = { dLat: number; dLon: number; minutes: number };

/**
 * Posuny posledného radarového snímku pre +15 až +60 min podľa
 * priemerného pohybu zrážok. Pri chýbajúcom alebo nereálnom odhade vráti [].
 */
export function nowcastOffsets(drift: RadarDrift | null): NowcastOffset[] {
  if (!drift || !Number.isFinite(drift.speedKmh) || drift.speedKmh > MAX_SPEED_KMH) return [];
  return NOWCAST_STEPS.map((minutes) => ({
    minutes,
    dLat: drift.dLatPerMin * minutes,
    dLon: drift.dLonPerMin * minutes,
  }));
}

/** Posunie hranice obrázka [[juh, západ], [sever, východ]] o daný posun. */
export function shiftBounds(
  b: [[number, number], [number, number]],
  o: { dLat: number; dLon: number },
): [[number, number], [number, number]] {
  return [
    [b[0][0] + o.dLat, b[0][1] + o.dLon],
    [b[1][0] + o.dLat, b[1][1] + o.dLon],
  ];
}
