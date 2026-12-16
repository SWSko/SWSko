/**
 * Hlásenia snehovej pokrývky (klientsky bezpečný modul).
 * Ukladajú sa do tabuľky reports ako samostatný typ javu; výška snehu je na začiatku textu,
 * takže netreba novú tabuľku ani stĺpec.
 */

export const SNOW_JAV = "Snehová pokrývka";

/** Ako dlho sa hlásenie počíta do mapy (pokrývka sa mení pomaly). */
export const SNOW_WINDOW_HOURS = 24;

/** Platnosť je odvodená od nahlásenia, nie od posledného obnovenia mapy. */
export function isSnowReportActive(createdAt: string, now = Date.now()): boolean {
  const expiresAt = new Date(createdAt).getTime() + SNOW_WINDOW_HOURS * 3_600_000;
  return Number.isFinite(expiresAt) && now < expiresAt;
}

const PREFIX = /^Výška snehu: (\d{1,3}) cm\.\s*/;

export function formatSnowText(depthCm: number, note: string): string {
  return `Výška snehu: ${Math.round(depthCm)} cm.${note.trim() ? ` ${note.trim()}` : ""}`;
}

/** Vytiahne výšku snehu a poznámku z textu hlásenia. */
export function parseSnowText(text: string | null | undefined): {
  depth: number | null;
  note: string;
} {
  const m = (text ?? "").match(PREFIX);
  if (!m) return { depth: null, note: text ?? "" };
  return { depth: Number(m[1]), note: (text ?? "").slice(m[0].length) };
}

/** Farba pre výšku snehu (cm) – rovnaká na mape, v zozname aj v ploche. */
export const SNOW_STOPS: [number, string][] = [
  [0, "#64748B"],
  [1, "#BAE6FD"],
  [5, "#7DD3FC"],
  [10, "#38BDF8"],
  [20, "#3B82F6"],
  [40, "#6366F1"],
  [70, "#A855F7"],
  [100, "#E879F9"],
];

export function snowColor(cm: number): string {
  let c = SNOW_STOPS[0]![1];
  for (const [v, col] of SNOW_STOPS) if (cm >= v) c = col;
  return c;
}

/** Rýchla voľba výšky vo formulári. */
export const SNOW_QUICK = [0, 2, 5, 10, 15, 20, 30, 50];

/**
 * Ultrazvukové snímače snehu niekedy hlásia nezmysly (napr. 119 cm v Podunajsku, kým okolie má 0–5 cm).
 * Stanicu vyradíme, ak je výrazne vyššia než medián jej 3 najbližších susedov (do 100 km).
 */
export function plausibleSnowStations<T extends { lat: number; lon: number; depth: number }>(
  list: T[],
): T[] {
  const km = (a: T, b: T) => {
    const dy = (a.lat - b.lat) * 111;
    const dx = (a.lon - b.lon) * 111 * Math.cos((a.lat * Math.PI) / 180);
    return Math.hypot(dx, dy);
  };
  return list.filter((s) => {
    const near = list
      .filter((o) => o !== s)
      .map((o) => ({ o, d: km(s, o) }))
      .filter((x) => x.d < 100)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .map((x) => x.o.depth)
      .sort((a, b) => a - b);
    if (near.length < 2) return true;
    const median = near[Math.floor(near.length / 2)]!;
    return s.depth <= median * 3 + 25;
  });
}
