import { createServerFn } from "@tanstack/react-start";
import { loadNowcast } from "@/lib/nowcast.server";
import type { Nowcast } from "@/lib/nowcast.data";
import { parseCountry } from "@/lib/countries";

export const getNowcast = createServerFn({ method: "GET" })
  .inputValidator((input: { okres: string; country?: string }) => {
    const okres = String(input?.okres ?? "").trim();
    if (!okres || okres.length > 80) throw new Error("Neplatný okres.");
    return { okres, country: parseCountry(input?.country) };
  })
  .handler(async ({ data }): Promise<Nowcast | null> => {
    try {
      return await loadNowcast(data.okres, data.country);
    } catch {
      // Zdroj dát je dočasne nedostupný – radšej nič nezobrazíme, než rozbiť stránku.
      return null;
    }
  });
