import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { validatePrecipRange } from "./precip-range";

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
  /** 24 h: stanice vynechané pre výpadok hodinových meraní */
  dropped?: Array<{ name: string; missing: number }>;
};

/**
 * Úhrny zrážok SHMÚ za 1–48 hodín. Pre oficiálne obdobia 1/6/24 h používa
 * celú zrážkomernú sieť, ostatné obdobia skladá z histórie automatických staníc.
 */
export const getStationPrecipSums = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z.object({ hours: z.number().int().min(1).max(48).default(24) }).parse(input ?? {}),
  )
  .handler(async ({ data }): Promise<StationPrecipResult> => {
    const { fetchShmuHistoryPrecipSums, fetchShmuPrecipSums } =
      await import("./shmu-precip-sums.server");
    const res =
      data.hours === 1 || data.hours === 6 || data.hours === 24
        ? await fetchShmuPrecipSums(data.hours)
        : await fetchShmuHistoryPrecipSums(data.hours);
    return { stations: res.stations, label: res.label, dropped: res.dropped ?? [] };
  });

export const getPrecipHistoryBounds = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchPrecipHistoryBounds } = await import("./shmu-precip-sums.server");
  return fetchPrecipHistoryBounds();
});

/** One hour per invocation keeps archive retrieval within request limits. */
export const preparePrecipArchiveHour = createServerFn({ method: "GET" })
  .validator((input: unknown) => {
    const { hour } = z.object({ hour: z.number().int().multipleOf(3_600_000) }).parse(input);
    if (hour < Date.now() - 50 * 3_600_000 || hour > Date.now())
      throw new Error("Obdobie je mimo dostupných 48 hodín.");
    return { hour };
  })
  .handler(async ({ data }) => {
    const { warmRainHour } = await import("./shmu-rain-archive.server");
    const rows = await warmRainHour(data.hour);
    return { intervals: rows.length };
  });

function parseRange(input: unknown) {
  const range = z
    .object({
      from: z.string().datetime({ offset: true }),
      to: z.string().datetime({ offset: true }),
    })
    .parse(input);
  const invalid = validatePrecipRange(range);
  if (invalid) throw new Error(invalid);
  return range;
}

export const getStationPrecipRange = createServerFn({ method: "GET" })
  .validator(parseRange)
  .handler(async ({ data }) => {
    const { fetchShmuRangePrecipSums } = await import("./shmu-precip-sums.server");
    return fetchShmuRangePrecipSums(data);
  });

/** Oficiálny úhrn SHMÚ k celej hodine, alebo null, ak ho SHMÚ pre obdobie nemá. */
export const getOfficialPrecipRange = createServerFn({ method: "GET" })
  .validator(parseRange)
  .handler(async ({ data }) => {
    const { fetchShmuOfficialRange } = await import("./shmu-precip-sums.server");
    return fetchShmuOfficialRange(data);
  });
