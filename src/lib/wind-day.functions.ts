import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";

export type { StationDayGust } from "@/lib/wind-day.server";

/** Dni s dostupnými meraniami vetra. */
export const listWindGustDays = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, max-age=60");
  return cached("wind-gust-days", 5 * 60_000, async () => {
    const { listGustDays } = await import("@/lib/wind-day.server");
    return listGustDays();
  });
});

/** Denné maximá nárazov vetra podľa staníc. */
export const getStationDayGusts = createServerFn({ method: "GET" })
  .inputValidator((input: { day: string }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input?.day ?? "")) throw new Error("Neplatný dátum.");
    return { day: input.day };
  })
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, max-age=60");
    return cached(`wind-day-gusts:${data.day}`, 10 * 60_000, async () => {
      const { fetchStationDayGusts } = await import("@/lib/wind-day.server");
      return fetchStationDayGusts(data.day);
    });
  });
