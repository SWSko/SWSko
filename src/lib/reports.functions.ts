import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { createServerSupabaseClient } from "./supabase-helpers";
import { AUTO_ONLY_JAV_TYPES } from "./jav-style";

const reportSchema = z.object({
  id: z.string(),
  typ_javu: z.string(),
  lokalita: z.string(),
  okres: z.string().nullable(),
  text_hlasenia: z.string().nullable(),
  obrazok_url: z.string().nullable(),
  author_id: z.string().nullable(),
  author_name: z.string().nullable(),
  lat: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : Number(v))),
  lon: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : Number(v))),
  created_at: z.string(),
  is_auto: z
    .boolean()
    .nullable()
    .optional()
    .transform((v) => v ?? false),
});

export type Report = z.infer<typeof reportSchema>;

const DEMO_REPORTS = [
  { typ_javu: "Búrka", lokalita: "Banská Bystrica", okres: "Banská Bystrica", lat: 48.734, lon: 19.117, text_hlasenia: "Silná búrka s hustým dažďom a častými bleskami." },
  { typ_javu: "Krupobitie", lokalita: "Zvolen", okres: "Zvolen", lat: 48.574, lon: 19.126, text_hlasenia: "Krúpy do 2 cm, trvali asi 5 minút." },
  { typ_javu: "Prívalový dážď", lokalita: "Poprad", okres: "Poprad", lat: 49.055, lon: 20.298, text_hlasenia: "Zatopená cesta pri centre." },
  { typ_javu: "Silný vietor", lokalita: "Žilina", okres: "Žilina", lat: 49.223, lon: 18.739, text_hlasenia: "Polámané konáre, nárazy okolo 80 km/h." },
  { typ_javu: "Dážď", lokalita: "Nitra", okres: "Nitra", lat: 48.307, lon: 18.086, text_hlasenia: "Trvalý mierny dážď." },
  { typ_javu: "Búrka", lokalita: "Košice", okres: "Košice I", lat: 48.716, lon: 21.261, text_hlasenia: "Búrka s prietržou mračien." },
  { typ_javu: "Blesk / bleskový výboj", lokalita: "Prešov", okres: "Prešov", lat: 48.998, lon: 21.239, text_hlasenia: "Blízky úder blesku." },
  { typ_javu: "Hmla", lokalita: "Liptovský Mikuláš", okres: "Liptovský Mikuláš", lat: 49.084, lon: 19.62, text_hlasenia: "Hustá hmla, dohľadnosť do 100 m." },
  { typ_javu: "Záplava", lokalita: "Michalovce", okres: "Michalovce", lat: 48.754, lon: 21.919, text_hlasenia: "Rozliaty potok pri obci." },
  { typ_javu: "Búrka", lokalita: "Detva", okres: "Detva", lat: 48.559, lon: 19.418, text_hlasenia: "Búrková bunka nad mestom." },
  { typ_javu: "Vysoké teploty", lokalita: "Hurbanovo", okres: "Komárno", lat: 47.874, lon: 18.193, text_hlasenia: "Nameraných 35,4 °C." },
  { typ_javu: "Silný vietor", lokalita: "Brezno", okres: "Brezno", lat: 48.804, lon: 19.639, text_hlasenia: "Nárazy vetra na hrebeňoch." },
].map((d, i) => ({
  id: `demo-${i}`,
  ...d,
  obrazok_url: null,
  author_id: null,
  author_name: "SWS",
  created_at: new Date(Date.now() - i * 4 * 60 * 1000).toISOString(),
  is_auto: d.typ_javu === "Vysoké teploty",
}));

export const listReports = createServerFn({ method: "GET" }).handler(async () => {
  return DEMO_REPORTS as unknown as Report[];
  const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
  const cutoff = new Date(Date.now() - 45 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("reports")
    .select(
      "id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_id, author_name, lat, lon, created_at, is_auto",
    )
    .gte("created_at", cutoff)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return z.array(reportSchema).parse(data ?? []);
});

export const listReportsByOkres = createServerFn({ method: "GET" }).handler(async () => {
  {
    const counts: Record<string, number> = {};
    for (const r of DEMO_REPORTS) counts[r.okres] = (counts[r.okres] ?? 0) + 1;
    return counts;
  }
  const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
  const cutoff = new Date(Date.now() - 45 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("reports")
    .select("okres")
    .gte("created_at", cutoff)
    .not("okres", "is", null);
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    const key = (row as { okres: string | null }).okres;
    if (!key) continue;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
});

const createReportSchema = z.object({
  typ_javu: z
    .string()
    .min(1, "Typ javu je povinný")
    .max(80)
    .refine((t) => !AUTO_ONLY_JAV_TYPES.includes(t), "Tento typ javu dopĺňa iba systém"),
  lokalita: z.string().trim().min(2, "Lokalita je povinná").max(120),
  okres: z.string().trim().max(80).optional().nullable(),
  text_hlasenia: z.string().trim().max(2000).optional().nullable(),
  obrazok_url: z.string().trim().url().max(500).optional().nullable().or(z.literal("")),
  author_name: z.string().trim().min(2).max(60).optional().nullable(),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lon: z.number().min(-180).max(180).optional().nullable(),
});

// Anonymous-friendly submit: uses anon client so anyone can insert.
export const createReport = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createReportSchema.parse(input))
  .handler(async ({ data }) => {
    // Derive author identity from the bearer token, never from client input.
    // Anonymous callers submit with author_id + author_name = NULL.
    let userId: string | null = null;
    let authedClient: ReturnType<typeof createClient<Database>> | null = null;

    const request = getRequest();
    const authHeader = request?.headers.get("authorization") ?? null;
    const token =
      authHeader && authHeader.startsWith("Bearer ")
        ? authHeader.slice("Bearer ".length).trim()
        : null;

    if (token && token.split(".").length === 3) {
      const verifier = createClient<Database>(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_PUBLISHABLE_KEY!,
        {
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
        },
      );
      const { data: claimsData, error: claimsErr } = await verifier.auth.getClaims(token);
      if (!claimsErr && claimsData?.claims?.sub) {
        userId = claimsData.claims.sub as string;
        // Insert as this user (RLS: author_id = auth.uid()).
        authedClient = createClient<Database>(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_PUBLISHABLE_KEY!,
          {
            global: { headers: { Authorization: `Bearer ${token}` } },
            auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
          },
        );
      }
    }

    // Derive a trustworthy display name for signed-in users only.
    let authorName: string | null = null;
    if (userId && authedClient) {
      const submitted = data.author_name?.trim() || null;
      if (submitted) {
        authorName = submitted;
      } else {
        const { data: prof } = await authedClient
          .from("profiles")
          .select("display_name, username")
          .eq("id", userId)
          .maybeSingle();
        authorName =
          (prof?.display_name?.trim() as string | undefined) ||
          (prof?.username?.trim() as string | undefined) ||
          null;
      }
    }

    const values = {
      typ_javu: data.typ_javu,
      lokalita: data.lokalita,
      okres: data.okres?.trim() || null,
      text_hlasenia: data.text_hlasenia?.trim() || null,
      obrazok_url: data.obrazok_url ? data.obrazok_url : null,
      author_id: userId,
      author_name: authorName,
      lat: data.lat ?? null,
      lon: data.lon ?? null,
    };

    let row: { id: string } | null = null;
    if (authedClient) {
      const { data: inserted, error } = await authedClient
        .from("reports")
        .insert(values)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      row = inserted;
    } else {
      // Anonymné hlásenie: anon nemá právo čítať riadky, preto bez návratu dát.
      const { error } = await createServerSupabaseClient().from("reports").insert(values);
      if (error) throw new Error(error.message);
    }

    // Upozorni používateľov z daného okresu a z priamo susediacich okresov.
    if (values.okres) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const title = `${values.typ_javu} v okrese ${values.okres}`;
        const body = values.lokalita
          ? `Nahlásené v lokalite ${values.lokalita}.`
          : "Nové hlásenie od používateľa.";
        await supabaseAdmin.from("notifications").insert({
          type: "report",
          title,
          body,
          url: "/hlasenia",
        });
        const { selectSubscribers } = await import("@/lib/push-targeting.server");
        const subs = await selectSubscribers(supabaseAdmin, "report", values.okres);
        if (subs.length) {
          const { sendPushToAll } = await import("@/lib/notifications.server");
          const { removed } = await sendPushToAll(subs, { title, body, url: "/hlasenia" });
          if (removed.length) {
            await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
          }
        }
      } catch (notifyError) {
        console.error("report notification failed", notifyError);
      }
    }

    return row;
  });

export const deleteReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("reports").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

const stormSchema = z.object({
  okres: z.string().trim().min(2).max(80),
  strikeCount: z.number().int().min(5).max(10000),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lon: z.number().min(-180).max(180).nullable().optional(),
});

/**
 * Creates an automatic storm report for a district when enough lightning
 * strikes were detected there. Server-side de-duplication: at most one
 * automatic report per district per 30 minutes, no matter how many browsers
 * report the same storm.
 */
export const reportStormDetection = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => stormSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const bucket = Math.floor(Date.now() / (30 * 60 * 1000));

    const { data: inserted, error } = await supabaseAdmin
      .from("reports")
      .upsert(
        {
          typ_javu: "Búrka",
          lokalita: data.okres,
          okres: data.okres,
          text_hlasenia: `Búrka v okrese ${data.okres} — ${data.strikeCount} výbojov za posledných 15 minút.`,
          author_id: null,
          author_name: "SWS",
          lat: data.lat ?? null,
          lon: data.lon ?? null,
          is_auto: true,
          auto_key: `${data.okres}:${bucket}`,
        },
        { onConflict: "auto_key", ignoreDuplicates: true },
      )
      .select("id");
    if (error) throw new Error(error.message);
    if (!inserted?.length) return { created: false as const };

    await supabaseAdmin.from("flash_news").insert({
      message: `Búrka v okrese ${data.okres} — ${data.strikeCount} výbojov za posledných 15 minút.`,
      severity: "warning",
      is_active: true,
      author_name: "SWS",
      expires_at: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
    });

    return { created: true as const };
  });
