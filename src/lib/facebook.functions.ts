import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  getFacebookCredentials,
  publishArticleToFacebook,
  testFacebookConnection,
} from "./facebook.server";

export const getFacebookStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { pageId, pageAccessToken } = getFacebookCredentials();
  return {
    configured: Boolean(pageId && pageAccessToken),
    pageId: pageId ?? null,
  };
});

export const testFacebookConnectionFn = createServerFn({ method: "POST" }).handler(async () => {
  const { pageId, pageAccessToken } = getFacebookCredentials();
  if (!pageId || !pageAccessToken) {
    return { ok: false, error: "Facebook credentials nie sú nastavené." } as const;
  }
  const res = await testFacebookConnection({ pageId, pageAccessToken });
  if (!res.ok) return { ok: false, error: res.error } as const;
  return { ok: true, pageId: res.pageId, pageName: res.pageName } as const;
});

export const publishToFacebook = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        articleId: z.string().uuid(),
        slug: z.string().min(1),
        title: z.string().min(1),
        message: z.string().min(1),
        origin: z.string().url().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { pageId, pageAccessToken } = getFacebookCredentials();
    if (!pageId || !pageAccessToken) {
      return { ok: false, error: "Facebook credentials nie sú nastavené." } as const;
    }

    const link = `${(data.origin ?? "https://swsko.sk").replace(/\/$/, "")}/aktuality/${data.slug}`;
    const result = await publishArticleToFacebook({
      pageId,
      pageAccessToken,
      title: data.title,
      message: data.message,
      link,
    });

    if (!result.ok) {
      return { ok: false, error: result.error } as const;
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("articles").update({ fb_post_id: result.postId }).eq("id", data.articleId);

    return { ok: true, postId: result.postId } as const;
  });

/** Ručné spustenie: grafika denných maxím ako FB príspevok s fotkou. */
export const publishDailyMaxFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
  try {
    const { publishDailyMaxToFacebook } = await import("@/lib/daily-max-facebook.server");
    const res = await publishDailyMaxToFacebook({
      origin: process.env["SITE_URL"] ?? "https://swsko.sk",
      force: true,
    });
    if (!res.posted) {
      return { ok: false, error: `Príspevok nebol vytvorený: ${res.reason ?? "neznámy dôvod"}` } as const;
    }
    return { ok: true, postId: res.postId!, stations: res.stations } as const;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Neznáma chyba" } as const;
  }
});

/** Ručné spustenie: grafika nočných miním ako FB príspevok s fotkou. */
export const publishNightMinFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
  try {
    const { publishNightMinToFacebook } = await import("@/lib/daily-max-facebook.server");
    const res = await publishNightMinToFacebook({
      origin: process.env["SITE_URL"] ?? "https://swsko.sk",
      force: true,
    });
    if (!res.posted) {
      return { ok: false, error: `Príspevok nebol vytvorený: ${res.reason ?? "neznámy dôvod"}` } as const;
    }
    return { ok: true, postId: res.postId!, stations: res.stations } as const;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Neznáma chyba" } as const;
  }
});

/** Ručné spustenie: hodinový príspevok (radar + situácia) na Facebook. */
export const publishReportsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    try {
      const { publishHourlyToFacebook } = await import("@/lib/hourly-facebook.server");
      const res = await publishHourlyToFacebook({
        origin: process.env["SITE_URL"] ?? "https://swsko.sk",
        force: true,
      });
      if (!res.posted) {
        return {
          ok: false,
          error: `Príspevok nebol vytvorený: ${res.reason ?? "neznámy dôvod"}`,
        } as const;
      }
      return { ok: true, postId: res.postId!, okresy: res.okresy, reports: res.storms } as const;
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Neznáma chyba" } as const;
    }
  });

/** Náhľad hodinového príspevku (radar + text) bez odoslania na Facebook. */
export const previewReportsImageFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    try {
      const { renderHourlyPreview } = await import("@/lib/hourly-facebook.server");
      const res = await renderHourlyPreview(process.env["SITE_URL"] ?? "https://swsko.sk");
      let bin = "";
      for (let i = 0; i < res.png.length; i += 0x8000) {
        bin += String.fromCharCode(...res.png.subarray(i, i + 0x8000));
      }
      return {
        ok: true,
        dataUrl: `data:image/png;base64,${btoa(bin)}`,
        caption: res.caption,
        okresy: res.situation.reportOkresy.length,
        reports: res.situation.stormOkresy.length,
      } as const;
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Neznáma chyba" } as const;
    }
  });

/** Stav prepínača automatického uverejňovania na Facebook. */
export const getFbAutoEnabledFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { FB_AUTO_KEY } = await import("@/lib/fb-auto.server");
    const { data } = await context.supabase
      .from("site_settings")
      .select("value")
      .eq("key", FB_AUTO_KEY)
      .maybeSingle();
    return { enabled: !(data?.value === false || data?.value === "false") };
  });

/** Zapne alebo vypne automatické uverejňovanie na Facebook. */
export const setFbAutoEnabledFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { FB_AUTO_KEY } = await import("@/lib/fb-auto.server");
    const { error } = await context.supabase.from("site_settings").upsert({
      key: FB_AUTO_KEY,
      value: data.enabled,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    return { enabled: data.enabled };
  });
