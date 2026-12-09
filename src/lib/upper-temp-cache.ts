export type UpperPoint = {
  hourly?: Record<string, (number | null)[] | string[]> & { time: string[] };
};
/** Teploty musia byť vždy; geopotenciál a tlak sú doplnkové (nie každý model ich má všade). */
export const UPPER_TEMP_VARIABLES = [
  "temperature_850hPa",
  "temperature_700hPa",
  "temperature_500hPa",
];
export const UPPER_VARIABLES = [
  ...UPPER_TEMP_VARIABLES,
  "geopotential_height_850hPa",
  "geopotential_height_700hPa",
  "geopotential_height_500hPa",
  "pressure_msl",
];

/** A forecast remains usable while all its pressure levels cover the requested valid time. */
export function usableUpperBatch(
  payload: unknown,
  length: number,
  time: string,
): payload is UpperPoint[] {
  if (!Array.isArray(payload) || payload.length !== length) return false;
  return payload.every((point: UpperPoint) => {
    const idx = point.hourly?.time?.indexOf(time) ?? -1;
    return (
      idx >= 0 &&
      UPPER_TEMP_VARIABLES.every((key) => {
        const v = point.hourly?.[key]?.[idx];
        return typeof v === "number" && Number.isFinite(v);
      })
    );
  });
}
