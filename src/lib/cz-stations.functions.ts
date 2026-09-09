import { createServerFn } from "@tanstack/react-start";
import type { CzStationsPayload } from "@/lib/cz-stations.server";

export const getCzStations = createServerFn({ method: "GET" }).handler(
  async (): Promise<CzStationsPayload> => {
    const { loadCzStations } = await import("@/lib/cz-stations.server");
    return loadCzStations();
  },
);
