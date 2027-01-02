const TZ = "Europe/Bratislava";
const clock = new Intl.DateTimeFormat("sk-SK", {
  timeZone: TZ,
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});
const day = new Intl.DateTimeFormat("sk-SK", { timeZone: TZ, day: "numeric", month: "numeric" });

/** „13:00“ */
export const rainClock = (ms: number) => clock.format(ms);
/** „2. 1. 13:00“ */
export const rainMoment = (ms: number) => `${day.format(ms)} ${clock.format(ms)}`;
