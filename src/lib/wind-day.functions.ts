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
  .validator((input: { day: string }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input?.day ?? "")) throw new Error("Neplatný dátum.");
    return { day: input.day };
  })
  .handler(async ({ data }) => {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Bratislava",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const isToday = data.day === today;
    const ttl = isToday ? 60_000 : 10 * 60_000;
    setResponseHeader("Cache-Control", `private, max-age=${isToday ? 30 : 60}`);
    return cached(
      `wind-day-gusts:${data.day}:${isToday ? Math.floor(Date.now() / ttl) : "final"}`,
      ttl,
      async () => {
        const { fetchStationDayGusts } = await import("@/lib/wind-day.server");
        return fetchStationDayGusts(data.day);
      },
    );
  });

/** Maximálne nárazy vetra každej stanice za poslednú hodinu. */
export const getStationHourGusts = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, max-age=30");
  return cached(`wind-hour-gusts:${Math.floor(Date.now() / 60_000)}`, 60_000, async () => {
    const { fetchStationRecentGusts } = await import("@/lib/wind-day.server");
    const list = await fetchStationRecentGusts(60);
    if (!list.length) throw new Error("Merania SHMÚ sú dočasne nedostupné, skúste o chvíľu.");
    return list;
  });
});
