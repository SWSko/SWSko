/** Nadmorská výška hlásení a orientačná hranica súvislého snehu. */

export type ElevPoint = { depth: number; elevation?: number | null | undefined };

/**
 * Najnižšia výška, nad ktorou má aspoň 80 % hlásení sneh (≥ 1 cm).
 * Vyžaduje aspoň 5 hlásení s výškou a 3 nad hranicou; inak null.
 */
export function estimateSnowLine(points: ElevPoint[]): number | null {
  const pts = points.filter(
    (p): p is { depth: number; elevation: number } =>
      p.elevation != null && Number.isFinite(p.elevation),
  );
  if (pts.length < 5) return null;
  const elevs = [...new Set(pts.map((p) => p.elevation))].sort((a, b) => a - b);
  for (const e of elevs) {
    const above = pts.filter((p) => p.elevation >= e);
    if (above.length < 3) return null;
    if (above.filter((p) => p.depth >= 1).length / above.length >= 0.8)
      return Math.round(e / 50) * 50;
  }
  return null;
}

const key = (lat: number, lon: number) => `${lat.toFixed(3)},${lon.toFixed(3)}`;

/** Výšky z Open-Meteo (DEM 90 m), po 100 bodoch. */
export async function fetchElevations(
  coords: { lat: number; lon: number }[],
): Promise<Record<string, number>> {
  const uniq = [...new Map(coords.map((c) => [key(c.lat, c.lon), c])).values()];
  const out: Record<string, number> = {};
  for (let i = 0; i < uniq.length; i += 100) {
    const chunk = uniq.slice(i, i + 100);
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${chunk.map((c) => c.lat.toFixed(3)).join(",")}&longitude=${chunk.map((c) => c.lon.toFixed(3)).join(",")}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("elevation");
    const json = (await res.json()) as { elevation?: number[] };
    chunk.forEach((c, j) => {
      const v = json.elevation?.[j];
      if (typeof v === "number" && Number.isFinite(v)) out[key(c.lat, c.lon)] = Math.round(v);
    });
  }
  return out;
}

export const elevationKey = key;
