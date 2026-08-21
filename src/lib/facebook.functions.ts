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

type PublishReportsResult =
  | { ok: true; postId: string; okresy: number; reports: number; windOkresy: number }
  | { ok: false; error: string; okresy: number; reports: number; windOkresy: number; reason?: string };

/**
 * Ručné spustenie: hodinový príspevok (radar + situácia) na Facebook.
 *
 * Volá presne ten istý hook ako cron (`/api/public/hooks/hourly-facebook`),
 * takže sa beh zapíše do denníka úloh a správa sa identicky ako automatický.
 */
export const publishReportsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<PublishReportsResult> => {
    const fail = (error: string, reason?: string): PublishReportsResult => ({
      ok: false,
      error,
      okresy: 0,
      reports: 0,
      windOkresy: 0,
      ...(reason ? { reason } : {}),
    });
    try {
      const site = (process.env["SITE_URL"] ?? "https://swsko.sk").replace(/\/$/, "");
      const { loadCronKey } = await import("@/lib/job-runs.server");
      const key = await loadCronKey();
      const response = await fetch(`${site}/api/public/hooks/hourly-facebook`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(key ? { "x-cron-secret": key } : {}),
        },
        body: JSON.stringify({ force: true }),
      });
      const text = await response.text();
      let payload: {
        ok?: boolean;
        error?: string;
        result?: {
          posted?: boolean;
          reason?: string;
          postId?: string;
          okresy?: number;
          storms?: number;
          windOkresy?: number;
        };
      };
      try {
        payload = JSON.parse(text) as typeof payload;
      } catch {
        return fail(`Server vrátil neplatnú odpoveď (HTTP ${response.status}).`);
      }
      if (!response.ok || payload.ok === false) {
        return fail(payload.error ?? `Úloha zlyhala (HTTP ${response.status}).`);
      }
      const res = payload.result ?? {};
      if (!res.posted) {
        return {
          ok: false,
          error: `Príspevok nebol vytvorený: ${res.reason ?? "neznámy dôvod"}`,
          okresy: res.okresy ?? 0,
          reports: res.storms ?? 0,
          windOkresy: res.windOkresy ?? 0,
          ...(res.reason ? { reason: res.reason } : {}),
        };
      }
      return {
        ok: true,
        postId: res.postId!,
        okresy: res.okresy ?? 0,
        reports: res.storms ?? 0,
        windOkresy: res.windOkresy ?? 0,
      };
    } catch (err) {
      return fail(err instanceof Error ? err.message : "Neznáma chyba");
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
    const { FB_INTERVAL_KEY } = await import("@/lib/fb-auto.server");
    const { data: iv } = await context.supabase
      .from("site_settings")
      .select("value")
      .eq("key", FB_INTERVAL_KEY)
      .maybeSingle();
    const interval = Number(iv?.value);
    return {
      enabled: !(data?.value === false || data?.value === "false"),
      interval: [30, 60, 120, 180, 360].includes(interval) ? interval : 30,
    };
  });

/** Zapne alebo vypne automatické uverejňovanie na Facebook. */
export const setFbAutoEnabledFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        enabled: z.boolean(),
        interval: z.union([z.literal(30), z.literal(60), z.literal(120), z.literal(180), z.literal(360)]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { FB_AUTO_KEY } = await import("@/lib/fb-auto.server");
    const { error } = await context.supabase.from("site_settings").upsert({
      key: FB_AUTO_KEY,
      value: data.enabled,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    if (data.interval) {
      const { FB_INTERVAL_KEY } = await import("@/lib/fb-auto.server");
      const { error: e2 } = await context.supabase.from("site_settings").upsert({
        key: FB_INTERVAL_KEY,
        value: data.interval,
        updated_at: new Date().toISOString(),
      });
      if (e2) throw e2;
    }
    return { enabled: data.enabled, interval: data.interval ?? 30 };
  });
