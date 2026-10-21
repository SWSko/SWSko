import { createServerFn } from "@tanstack/react-start";

export type LiveGust = {
  stationId: number;
  name: string;
  lat: number;
  lon: number;
  gust: number;
  windDir?: number | null;
  measuredAt: string;
};

let cache: { at: number; data: LiveGust[] } | null = null;
const CACHE_MS = 60_000;

/**
 * Maximálny náraz vetra každej slovenskej automatickej stanice za posledných
 * 10 minút. Dáta sa čítajú priamo zo SHMÚ a držia sa minútu v pamäti.
 */
export const listLiveGusts = createServerFn({ method: "GET" }).handler(
  async (): Promise<LiveGust[]> => {
    if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
    const { fetchGustsWindow } = await import("./shmu-wind.server");
    const data = await fetchGustsWindow(10);
    cache = { at: Date.now(), data };
    return data;
  },
);
