import { createServerFn } from "@tanstack/react-start";
import type { AtStationsPayload } from "@/lib/at-stations.server";

export const getAtStations = createServerFn({ method: "GET" }).handler(
  async (): Promise<AtStationsPayload> => {
    const { loadAtStations } = await import("@/lib/at-stations.server");
    return loadAtStations();
  },
);
