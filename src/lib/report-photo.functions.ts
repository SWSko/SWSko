import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { REPORT_PHOTO_HOURS } from "./report-photo";
import { reportSchema } from "./reports.functions";

const MAX_BYTES = 1_800_000;
/** Fotky hlásení ležia v súkromnom buckete snehových fotiek v priečinku report/. */
export const REPORT_PHOTO_BUCKET = "snow-photos";
export const REPORT_PHOTO_PREFIX = "report/";

/** Nahratie fotky k hláseniu (JPEG zmenšený v prehliadači). Fotka sa po 24 h zmaže. */
export const uploadReportPhoto = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ base64: z.string().min(100).max(2_500_000) }).parse(input),
  )
  .handler(async ({ data }) => {
    const bin = atob(data.base64);
    if (bin.length > MAX_BYTES) throw new Error("Fotka je príliš veľká.");
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error("Nepodporovaný formát fotky.");
    const name = `${crypto.randomUUID()}.jpg`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { requestUser } = await import("./request-user.server");
    const { enforceRateLimit } = await import("./rate-limit.server");
    const request = getRequest();
    await enforceRateLimit(supabaseAdmin, "photo", request, (await requestUser(request))?.userId);
    const { error } = await supabaseAdmin.storage
      .from(REPORT_PHOTO_BUCKET)
      .upload(`${REPORT_PHOTO_PREFIX}${name}`, bytes, { contentType: "image/jpeg" });
    if (error) throw new Error("Fotku sa nepodarilo nahrať.");
    const origin = new URL(getRequest()?.url ?? "https://swsko.sk").origin;
    return { url: `${origin}/api/public/report-photo/${name}` };
  });

/** Hlásenia s fotkou za posledných 24 hodín – fotogaléria. */
export const listReportPhotos = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z.object({ country: z.enum(["SK", "CZ", "AT", "PL", "HU"]).default("SK") }).parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cutoff = new Date(Date.now() - REPORT_PHOTO_HOURS * 3_600_000).toISOString();
    const { data: rows, error } = await supabaseAdmin
      .from("reports")
      .select(
        "id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_name, lat, lon, created_at, is_auto",
      )
      .eq("country", data.country)
      .not("obrazok_url", "is", null)
      .gte("created_at", cutoff)
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) throw error;
    return z.array(reportSchema).parse(rows ?? []);
  });
