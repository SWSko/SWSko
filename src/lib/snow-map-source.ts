export type SnowMapSource = "people" | "shmu";

/** Keep map markers and interpolated area on the same exclusive source. */
export function selectSnowMapData<P, S>(source: SnowMapSource, points: P[], stations: S[]) {
  return source === "shmu"
    ? { points: [] as P[], stations }
    : { points, stations: [] as S[] };
}