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
 * Úhrny zrážok SHMÚ za 1–48 hodín. Pre oficiálne obdobia 1/6/24 h používa
 * celú zrážkomernú sieť, ostatné obdobia skladá z histórie automatických staníc.
 */
export const getStationPrecipSums = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z
      .object({ hours: z.number().int().min(1).max(48).default(24) })
      .parse(input ?? {}),
  )
  .handler(async ({ data }): Promise<StationPrecipResult> => {
    const { fetchShmuHistoryPrecipSums, fetchShmuPrecipSums } = await import(
      "./shmu-precip-sums.server"
    );
    const res =
      data.hours === 1 || data.hours === 6 || data.hours === 24
        ? await fetchShmuPrecipSums(data.hours)
        : await fetchShmuHistoryPrecipSums(data.hours);
    return { stations: res.stations, label: res.label };
  });
