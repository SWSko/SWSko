/**
 * Zjednodušená slovná stupnica zrážok pre stránku Zrážky.
 * Farby radaru ostávajú podrobné; tu sa len zlučujú do štyroch kategórií.
 */
export type PrecipGroup = {
  /** najnižšia odrazivosť (dBZ), od ktorej kategória platí */
  min: number;
  labelKey:
    "map.precip.light" | "map.precip.moderate" | "map.precip.heavy" | "map.precip.heavyHail";
};

export const PRECIP_GROUPS: PrecipGroup[] = [
  { min: 12, labelKey: "map.precip.light" },
  { min: 25, labelKey: "map.precip.moderate" },
  { min: 35, labelKey: "map.precip.heavy" },
  { min: 60, labelKey: "map.precip.heavyHail" },
];

/** Index kategórie pre odrazivosť, -1 = pod stupnicou. */
export function precipGroupOf(dbz: number): number {
  let g = -1;
  PRECIP_GROUPS.forEach((group, i) => {
    if (dbz >= group.min) g = i;
  });
  return g;
}

/** Horná hranica kategórie (dBZ), posledná je otvorená. */
export function precipGroupMax(index: number): number {
  return PRECIP_GROUPS[index + 1]?.min ?? Infinity;
}
