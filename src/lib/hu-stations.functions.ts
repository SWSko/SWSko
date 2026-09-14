import { createServerFn } from "@tanstack/react-start";
import type { HuStationsPayload } from "@/lib/hu-stations.server";

export const getHuStations = createServerFn({ method: "GET" }).handler(
  async (): Promise<HuStationsPayload> => {
    const { loadHuStations } = await import("@/lib/hu-stations.server");
    return loadHuStations();
  },
);
