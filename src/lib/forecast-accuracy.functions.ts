import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ForecastAccuracy } from "./forecast-accuracy";

/** Verejné: presnosť predpovedí za 7 alebo 30 dní (len súhrny, hodina v zdieľanej cache). */
export const getForecastAccuracy = createServerFn({ method: "GET" })
  .validator((input) => z.object({ days: z.union([z.literal(7), z.literal(30)]) }).parse(input))
  .handler(async ({ data }): Promise<ForecastAccuracy> => {
    const { edgeCached } = await import("./server-cache");
    return edgeCached(
      `forecast-accuracy:${data.days}`,
      3600_000,
      async () => {
        const { loadForecastEval } = await import("./forecast-eval.server");
        const { buildForecastAccuracy } = await import("./forecast-accuracy");
        return buildForecastAccuracy(await loadForecastEval(data.days));
      },
      { shouldStore: (v) => v.evaluatedDays > 0 },
    );
  });
