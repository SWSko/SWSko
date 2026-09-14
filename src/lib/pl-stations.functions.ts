import { createServerFn } from "@tanstack/react-start";
import type { PlStationsPayload } from "@/lib/pl-stations.server";

export const getPlStations = createServerFn({ method: "GET" }).handler(
  async (): Promise<PlStationsPayload> => {
    const { loadPlStations } = await import("@/lib/pl-stations.server");
    return loadPlStations();
  },
);
