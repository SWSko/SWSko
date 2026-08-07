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
  speedKmh: number | null;
  /** koniec šípky pohybu (extrapolácia 15 min dopredu) */
  arrowTo: [number, number] | null;
  lastTime: number;
};

const CLUSTER_RADIUS_KM = 18;
const BUFFER_KM = 4;
const KM_PER_DEG_LAT = 111.32;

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

/** 0 = sever, rastie po smere hodinových ručičiek */
function bearingBetween(
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
): number {
  const dy = (to.lat - from.lat) * KM_PER_DEG_LAT;
  const dx = (to.lon - from.lon) * kmPerDegLon((from.lat + to.lat) / 2);
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  return (deg + 360) % 360;
}

const COMPASS = ["S", "SV", "V", "JV", "J", "JZ", "Z", "SZ"];

export function compassLabel(bearing: number): string {
  return COMPASS[Math.round(bearing / 45) % 8];
}

export function directionText(cell: StormCell): string {
  if (cell.bearing == null) return "smer sa zatiaľ nedá určiť";
  const speed = cell.speedKmh != null && cell.speedKmh >= 3 ? ` · ~${Math.round(cell.speedKmh)} km/h` : "";
  return `postupuje na ${compassLabel(cell.bearing)}${speed}`;
}

function offset(
  point: { lat: number; lon: number },
  bearing: number,
  km: number,
): [number, number] {
  const rad = (bearing * Math.PI) / 180;
  const dLat = (Math.cos(rad) * km) / KM_PER_DEG_LAT;
  const dLon = (Math.sin(rad) * km) / kmPerDegLon(point.lat);
  return [point.lat + dLat, point.lon + dLon];
}

/**
 * Zoskupí výboje do búrkových buniek (greedy podľa vzdialenosti) a pre každú
 * odhadne smer pohybu porovnaním ťažiska staršej a novšej polovice výbojov.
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

      // smer pohybu: ťažisko staršej vs. novšej polovice
      let bearing: number | null = null;
      let speedKmh: number | null = null;
      let arrowTo: [number, number] | null = null;
      if (c.pts.length >= 6) {
        // lineárna regresia polohy v čase → rýchlosť posunu bunky
        const n = c.pts.length;
        const meanT = c.pts.reduce((s, p) => s + p.time, 0) / n;
        let stt = 0;
        let sLat = 0;
        let sLon = 0;
        for (const p of c.pts) {
          const dt = p.time - meanT;
          stt += dt * dt;
          sLat += dt * (p.lat - c.lat);
          sLon += dt * (p.lon - c.lon);
        }
        const spanH = (c.pts[n - 1].time - c.pts[0].time) / 3_600_000;
        if (stt > 0 && spanH > 0.03) {
          const latPerH = (sLat / stt) * 3_600_000;
          const lonPerH = (sLon / stt) * 3_600_000;
          const dy = latPerH * KM_PER_DEG_LAT;
          const dx = lonPerH * kmPerDegLon(c.lat);
          const speed = Math.hypot(dx, dy);
          if (speed >= 5) {
            bearing = (((Math.atan2(dx, dy) * 180) / Math.PI) + 360) % 360;
            speedKmh = Math.min(120, speed);
            arrowTo = offset({ lat: c.lat, lon: c.lon }, bearing, Math.max(12, radiusKm + 8));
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
        speedKmh,
        arrowTo,
        lastTime: c.pts[c.pts.length - 1].time,
      };
    })
    .sort((a, b) => b.count - a.count);
}