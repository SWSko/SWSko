/**
 * Zhlukovanie bleskových výbojov do búrkových buniek a odhad smeru pohybu.
 * Používa sa na mape bleskov aj pri exporte grafiky pre sociálne siete.
 */

export type StrikePoint = { lat: number; lon: number; time: number };

export type StormCell = {
  id: string;
  count: number;
  center: [number, number]; // [lat, lon]
  /** obrys zasiahnutej oblasti (konvexný obal + rezerva), [lat, lon][] */
  hull: [number, number][];
  /** polomer oblasti v km (pre malé bunky, keď obal nedáva zmysel) */
  radiusKm: number;
  /** smer pohybu v stupňoch (0 = na sever, 90 = na východ), null ak sa nedá určiť */
  bearing: number | null;
  lastTime: number;
  /** výboje patriace do bunky (na určenie okresov) */
  points: StrikePoint[];
  /** pomenovanie bunky podľa okresov, napr. „Pezinok / Senec“ */
  label?: string;
};

const CLUSTER_RADIUS_KM = 18;
const BUFFER_KM = 4;
const KM_PER_DEG_LAT = 111.32;

/** Hranica SR + tesné okolie (~35 km) – do grafiky nechceme vzdialené búrky. */
const SK_BOUNDS = { minLat: 47.73, maxLat: 49.61, minLon: 16.83, maxLon: 22.57 };
const SK_MARGIN_DEG = 0.35;

/** Je bod nad Slovenskom alebo tesne pri jeho hranici? */
export function isNearSlovakia(lat: number, lon: number): boolean {
  return (
    lat >= SK_BOUNDS.minLat - SK_MARGIN_DEG &&
    lat <= SK_BOUNDS.maxLat + SK_MARGIN_DEG &&
    lon >= SK_BOUNDS.minLon - SK_MARGIN_DEG &&
    lon <= SK_BOUNDS.maxLon + SK_MARGIN_DEG
  );
}

function kmPerDegLon(lat: number): number {
  return KM_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
}


export function distanceKm(a: StrikePoint, b: { lat: number; lon: number }): number {
  const dy = (a.lat - b.lat) * KM_PER_DEG_LAT;
  const dx = (a.lon - b.lon) * kmPerDegLon((a.lat + b.lat) / 2);
  return Math.hypot(dx, dy);
}

function convexHull(points: [number, number][]): [number, number][] {
  // points: [x, y]; Andrew monotone chain
  if (points.length < 3) return points;
  const pts = [...points].sort((p, q) => (p[0] === q[0] ? p[1] - q[1] : p[0] - q[0]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
      lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
      upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

const COMPASS = ["S", "SV", "V", "JV", "J", "JZ", "Z", "SZ"];

export function compassLabel(bearing: number): string {
  return COMPASS[Math.round(bearing / 45) % 8];
}

export function directionText(cell: StormCell): string {
  if (cell.bearing == null) return "smer sa zatiaľ nedá určiť";
  return `postupuje na ${compassLabel(cell.bearing)}`;
}

/**
 * Skombinuje smer z radarových snímok a smer z posledných výbojov
 * (vážený kruhový priemer; radar má väčšiu váhu, lebo je stabilnejší).
 */
export function combineBearings(
  radarBearing: number | null | undefined,
  strikeBearing: number | null | undefined,
  radarWeight = 0.65,
): number | null {
  if (radarBearing == null && strikeBearing == null) return null;
  if (radarBearing == null) return strikeBearing ?? null;
  if (strikeBearing == null) return radarBearing;
  const r = (radarBearing * Math.PI) / 180;
  const s = (strikeBearing * Math.PI) / 180;
  const x = Math.sin(r) * radarWeight + Math.sin(s) * (1 - radarWeight);
  const y = Math.cos(r) * radarWeight + Math.cos(s) * (1 - radarWeight);
  if (Math.hypot(x, y) < 1e-6) return radarBearing;
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

/**
 * Pomenuje bunku podľa okresov, v ktorých sa výboje vyskytujú
 * (max. 2 najzasiahnutejšie + počet ďalších).
 */
export function cellLabel(
  cell: StormCell,
  resolveOkres: (lat: number, lon: number) => string | null,
): string {
  const tally = new Map<string, number>();
  for (const p of cell.points) {
    const okres = resolveOkres(p.lat, p.lon);
    if (!okres) continue;
    tally.set(okres, (tally.get(okres) ?? 0) + 1);
  }
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  if (!ranked.length) return "neurčená oblasť";
  const shown = ranked.slice(0, 2).join(" / ");
  const rest = ranked.length - 2;
  return rest > 0 ? `${shown} +${rest}` : shown;
}

/**
 * Zoskupí výboje do búrkových buniek (greedy podľa vzdialenosti) a pre každú
 * odhadne orientačný smer pohybu z posunu výbojov v čase (spresní ho radar).
 */
export function computeStormCells(strikes: StrikePoint[], minCount = 3): StormCell[] {
  const sorted = [...strikes].sort((a, b) => a.time - b.time);
  const clusters: { pts: StrikePoint[]; lat: number; lon: number }[] = [];

  for (const s of sorted) {
    let best: (typeof clusters)[number] | null = null;
    let bestDist = Infinity;
    for (const c of clusters) {
      const d = distanceKm(s, c);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    if (best && bestDist <= CLUSTER_RADIUS_KM) {
      best.pts.push(s);
      best.lat = best.pts.reduce((sum, p) => sum + p.lat, 0) / best.pts.length;
      best.lon = best.pts.reduce((sum, p) => sum + p.lon, 0) / best.pts.length;
    } else {
      clusters.push({ pts: [s], lat: s.lat, lon: s.lon });
    }
  }

  return clusters
    .filter((c) => c.pts.length >= minCount)
    .map((c, i): StormCell => {
      const center: [number, number] = [c.lat, c.lon];
      const radiusKm = Math.max(
        5,
        Math.min(CLUSTER_RADIUS_KM, Math.max(...c.pts.map((p) => distanceKm(p, c))) + BUFFER_KM),
      );

      // konvexný obal v km-rovine, potom rozšírený od stredu o rezervu
      const kx = kmPerDegLon(c.lat);
      const planar = c.pts.map((p): [number, number] => [
        (p.lon - c.lon) * kx,
        (p.lat - c.lat) * KM_PER_DEG_LAT,
      ]);
      const hullPlanar = convexHull(planar);
      const hull: [number, number][] =
        hullPlanar.length >= 3
          ? hullPlanar.map(([x, y]) => {
              const len = Math.hypot(x, y) || 1;
              const ex = x + (x / len) * BUFFER_KM;
              const ey = y + (y / len) * BUFFER_KM;
              return [c.lat + ey / KM_PER_DEG_LAT, c.lon + ex / kx];
            })
          : [];

      // smer pohybu z posledných 10 výbojov (lineárna regresia polohy v čase)
      let bearing: number | null = null;
      const recentPts = c.pts.slice(-10);
      if (recentPts.length >= 6) {
        const n = recentPts.length;
        const meanT = recentPts.reduce((s, p) => s + p.time, 0) / n;
        const meanLat = recentPts.reduce((s, p) => s + p.lat, 0) / n;
        const meanLon = recentPts.reduce((s, p) => s + p.lon, 0) / n;
        let stt = 0;
        let sLat = 0;
        let sLon = 0;
        for (const p of recentPts) {
          const dt = p.time - meanT;
          stt += dt * dt;
          sLat += dt * (p.lat - meanLat);
          sLon += dt * (p.lon - meanLon);
        }
        const spanH = (recentPts[n - 1].time - recentPts[0].time) / 3_600_000;
        if (stt > 0 && spanH > 0.03) {
          const latPerH = (sLat / stt) * 3_600_000;
          const lonPerH = (sLon / stt) * 3_600_000;
          const dy = latPerH * KM_PER_DEG_LAT;
          const dx = lonPerH * kmPerDegLon(c.lat);
          const speed = Math.hypot(dx, dy);
          if (speed >= 5) {
            bearing = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
          }
        }
      }

      return {
        id: `cell-${i}-${c.pts.length}`,
        count: c.pts.length,
        center,
        hull,
        radiusKm,
        bearing,
        lastTime: c.pts[c.pts.length - 1].time,
        points: c.pts,
      };
    })
    .sort((a, b) => b.count - a.count);
}
