import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Poistka pre celý web; bežne zaberie limit na jedného návštevníka. */
const HOURLY_CAP = 200;

const submitSchema = z.object({
  message: z.string().trim().min(5, "Popíš chybu aspoň pár slovami.").max(2000),
  page: z.string().max(500).optional().nullable(),
  email: z
    .string()
    .trim()
    .max(200)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Neplatný e-mail."),
  /** Skryté pole – vypĺňajú ho len roboty. */
  website: z.string().max(200).optional().nullable(),
});

/** Verejné: návštevník nahlási chybu webu. Zapisuje len server. */
export const submitBugReport = createServerFn({ method: "POST" })
  .validator((input: unknown) => submitSchema.parse(input))
  .handler(async ({ data }) => {
    // robot vyplnil skryté pole – tváríme sa, že je všetko v poriadku
    if (data.website) return { ok: true as const };
    const { getRequest } = await import("@tanstack/react-start/server");
    const request = getRequest();
    const userAgent = request?.headers.get("user-agent")?.slice(0, 300) ?? null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit(supabaseAdmin, "bug", request);

    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await supabaseAdmin
      .from("bug_reports")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since);
    if ((count ?? 0) >= HOURLY_CAP) {
      throw new Error(
        "Práve prišlo veľa hlásení. Skús to prosím o chvíľu alebo napíš na info@swsko.sk.",
      );
    }

    const { error } = await supabaseAdmin.from("bug_reports").insert({
      message: data.message,
      // len cesta na tomto webe (napr. /blesky), nič iné sa ako odkaz neuloží
      page: data.page && /^\/(?!\/)/.test(data.page) ? data.page.slice(0, 500) : null,
      email: data.email,
      user_agent: userAgent,
    });
    if (error) {
      console.error("submitBugReport", error.message);
      throw new Error("Hlásenie sa nepodarilo uložiť. Napíš nám prosím na info@swsko.sk.");
    }
    return { ok: true as const };
  });

export type BugReport = {
  id: string;
  message: string;
  page: string | null;
  user_agent: string | null;
  email: string | null;
  status: "new" | "resolved";
  created_at: string;
};

/** Admin: zoznam nahlásených chýb (najnovšie hore). */
export const listBugReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BugReport[]> => {
    const { data, error } = await context.supabase
      .from("bug_reports")
      .select("id, message, page, user_agent, email, status, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return (data ?? []) as BugReport[];
  });

/** Admin: označí chybu ako vyriešenú / znova otvorí, alebo ju zmaže. */
export const updateBugReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({ id: z.string().uuid(), action: z.enum(["resolve", "reopen", "delete"]) })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const table = context.supabase.from("bug_reports");
    const { error } =
      data.action === "delete"
        ? await table.delete().eq("id", data.id)
        : await table
            .update({ status: data.action === "resolve" ? "resolved" : "new" })
            .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
