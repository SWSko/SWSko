import { DISTRICT_CENTERS } from "./district-centers";
import { SHMU_STATIONS, isMountainStation, type ShmuStation } from "./shmu-stations";

type Point = { lat: number; lon: number };
const km = (a: Point, b: Point) =>
  Math.hypot(
    (a.lat - b.lat) * 111,
    (a.lon - b.lon) * 111 * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180),
  );

/** Stanice, ktoré patria k danému okresu (podľa najbližšieho ťažiska okresu). */
export function stationsInOkres(okres: string): ShmuStation[] {
  return SHMU_STATIONS.filter(
    (s) => DISTRICT_CENTERS.reduce((a, c) => (km(s, c) < km(s, a) ? c : a)).name === okres,
  );
}

/** Stanica za okres: v okresnom meste, inak najbližšia k stredu okresu. Vrcholy hôr sa nerátajú. */
export function okresStation(okres: string): { station: ShmuStation; km: number } | null {
  const center = DISTRICT_CENTERS.find((c) => c.name === okres);
  if (!center) return null;
  const valley = SHMU_STATIONS.filter((s) => !isMountainStation(s.name));
  const station =
    valley.find((s) => s.name === okres) ??
    valley.reduce((a, s) => (km(s, center) < km(a, center) ? s : a));
  return { station, km: Math.round(km(station, center)) };
}
