import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { createServerSupabaseClient } from "./supabase-helpers";
import type { HereNow } from "./here-now.server";

export type { HereNow, HereNowStation, HereNowReport, HereNowHint } from "./here-now.server";

// obmedzené na okolie Slovenska
const inputSchema = z.object({
  lat: z.number().min(46.5).max(50.5),
  lon: z.number().min(15.5).max(24),
});

/** Prehľad situácie okolo zadaných GPS súradníc (teplota, vietor, hlásenia, zrážky, búrky). */
export const getHereNow = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<HereNow> => {
    const { buildHereNow } = await import("./here-now.server");
    const origin = new URL(getRequest().url).origin;
    const supabase = createServerSupabaseClient();
    return buildHereNow(supabase, origin, data.lat, data.lon);
  });
