import { createServerFn } from "@tanstack/react-start";

export type EuObservationDto = {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  temp: number | null;
  gust: number | null;
  time: string | null;
};

/** Verejné čítanie európskych teplôt a nárazov vetra pre celoeurópsku mapu. */
export const getEuObservations = createServerFn({ method: "GET" }).handler(
  async (): Promise<EuObservationDto[]> => {
    const { fetchEuObservations } = await import("./eu-observations.server");
    try {
      return await fetchEuObservations();
    } catch {
      return [];
    }
  },
);
