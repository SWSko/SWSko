import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { edgeCached } from "@/lib/server-cache";
import { forecastPoint } from "@/lib/district-lookup";
import { parseCountry } from "@/lib/countries";
import type { TextForecast } from "@/lib/text-forecast";

export const getTextForecast = createServerFn({ method: "GET" })
  .inputValidator((input: { okres: string; country?: string }) => {
    const okres = String(input?.okres ?? "").trim();
    if (!okres || okres.length > 80) throw new Error("Neplatný okres.");
    return { okres, country: parseCountry(input?.country) };
  })
  .handler(async ({ data }): Promise<TextForecast> => {
    const { fetchTextForecast } = await import("@/lib/text-forecast.data");
    const { fetchAladinDistricts } = await import("@/lib/district-forecast.data");
    setResponseHeader("Cache-Control", "public, max-age=900, s-maxage=1800");
    const center = forecastPoint(data.country, data.okres);
    if (!center) throw new Error("Okres sa nenašiel.");
    // po hodinách: text „od 14:00“ musí sedieť s aktuálnou hodinou
    const slot = Math.floor(Date.now() / 3_600_000);
    return edgeCached(
      `text-forecast:v2:${data.country}:${center.name}:${slot}`,
      60 * 60_000,
      async () =>
        fetchTextForecast(center, data.country === "SK" ? await fetchAladinDistricts() : null),
    );
  });
