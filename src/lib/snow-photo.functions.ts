import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

const MAX_BYTES = 1_500_000;

/** Nahratie fotky k snehovému hláseniu (JPEG zmenšený v prehliadači). Vracia trvalú adresu fotky. */
export const uploadSnowPhoto = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ base64: z.string().min(100).max(2_100_000) }).parse(input),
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
      .from("snow-photos")
      .upload(name, bytes, { contentType: "image/jpeg" });
    if (error) throw new Error("Fotku sa nepodarilo nahrať.");
    const origin = new URL(getRequest()?.url ?? "https://swsko.sk").origin;
    return { url: `${origin}/api/public/snow-photo/${name}` };
  });
