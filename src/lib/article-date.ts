/** Dátum článku v slovenskom čase, rovnaký na serveri aj v prehliadači. */
export function articleDate(date: string | null): string {
  if (!date) return "";
  return new Date(date).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Bratislava",
  });
}
