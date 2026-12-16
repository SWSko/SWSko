import { createServerFn } from "@tanstack/react-start";
import type { ClimateRecent } from "@/lib/climate-anomaly";

/** Verejné: posledné dni reanalýzy a meraní pre referenčné stanice. */
export const getClimateRecent = createServerFn({ method: "GET" }).handler(
  async (): Promise<ClimateRecent> => {
    const { loadClimateRecent } = await import("@/lib/climate-anomaly.server");
    return loadClimateRecent();
  },
);
