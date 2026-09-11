import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type StationPrecipSum = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** úhrn zrážok za zvolené obdobie [mm] */
  mm: number;
};

export type StationPrecipResult = {
  stations: StationPrecipSum[];
  /** popis obdobia a času merania priamo zo SHMÚ */
  label: string | null;
};

/**
 * Oficiálne úhrny zrážok SHMÚ za posledných 1/6/24 hodín zo všetkých
 * zrážkomerných staníc (meteostanice aj zrážkomerná sieť).
 */
export const getStationPrecipSums = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z
      .object({ hours: z.union([z.literal(1), z.literal(6), z.literal(24)]).default(24) })
      .parse(input ?? {}),
  )
  .handler(async ({ data }): Promise<StationPrecipResult> => {
    const { fetchShmuPrecipSums } = await import("./shmu-precip-sums.server");
    const res = await fetchShmuPrecipSums(data.hours);
    return { stations: res.stations, label: res.label };
  });
