/** Rozsah mozaiky radaru strednej Európy (klientsky bezpečný modul). */
export const EURO_BOUNDS = {
  south: 44.2,
  west: 5.0,
  north: 55.4,
  east: 26.5,
};

/** Šírka výstupného PNG; výška sa dopočíta z Mercatorovho pomeru. */
export const EURO_PNG_WIDTH = 1200;

export function mercY(lat: number): number {
  const p = Math.max(-85, Math.min(85, lat)) * (Math.PI / 180);
  return Math.log(Math.tan(Math.PI / 4 + p / 2));
}

export function euroPngHeight(width = EURO_PNG_WIDTH): number {
  const dx = ((EURO_BOUNDS.east - EURO_BOUNDS.west) * Math.PI) / 180;
  const dy = mercY(EURO_BOUNDS.north) - mercY(EURO_BOUNDS.south);
  return Math.round((width * dy) / dx);
}
