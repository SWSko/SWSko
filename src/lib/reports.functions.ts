import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ownPhotoUrl, reportAuthorName } from "./report-input";
import { AUTO_ONLY_JAV_TYPES, JAV_TYPES } from "./jav-style";
import { allRows } from "./all-rows";
import { SNOW_JAV, SNOW_WINDOW_HOURS } from "./snow";
import { activeReportsFilter } from "./report-validity";
import { isStaff } from "./staff-check";
import { DRIZZLE_JAV, ICE_TRIGGER_JAV } from "./ice-risk";
import type { CountryCode } from "./countries";

/** Vstup zoznamov: krajina, ktorej hlásenia chceme (SK je predvolená). */
const countryInput = (input?: { country?: CountryCode } | undefined): { country: CountryCode } => ({
  country: input?.country ?? "SK",
});

/** Strop, aby mapa v mobile nezamrzla ani pri rozsiahlej búrke. */
const MAX_REPORTS = 3000;

export const reportSchema = z.object({
  id: z.string(),
  typ_javu: z.string(),
  lokalita: z.string(),
  okres: z.string().nullable(),
  text_hlasenia: z.string().nullable(),
  obrazok_url: z.string().nullable(),
  // ID autora sa verejne neposiela (klient ho nepotrebuje)
  author_id: z
    .string()
    .nullable()
    .optional()
    .transform((): string | null => null),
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
  // predĺženie platnosti (hmla, poľadovica); staršie a archivované hlásenia ho nemajú
  valid_until: z.string().nullable().optional(),
  confirm_count: z.number().nullable().optional(),
  confirm_note: z.string().nullable().optional(),
});

export type Report = z.infer<typeof reportSchema>;

export const listReports = createServerFn({ method: "GET" })
  .validator(countryInput)
  .handler(async ({ data: input }) => {
    const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
    const active = activeReportsFilter(Date.now());
    const rows = await allRows(
      (from, to) =>
        supabase
          .from("reports")
          .select(
            "id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_name, lat, lon, created_at, is_auto, valid_until, confirm_count, confirm_note",
          )
          .eq("country", input.country)
          .neq("typ_javu", SNOW_JAV) // snehová pokrývka má vlastnú stránku
          .or(active)
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to),
      MAX_REPORTS,
    );
    return z.array(reportSchema).parse(rows);
  });

export const listReportsByOkres = createServerFn({ method: "GET" })
  .validator(countryInput)
  .handler(async ({ data: input }) => {
    const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
    const active = activeReportsFilter(Date.now());
    const data = await allRows(
      (from, to) =>
        supabase
          .from("reports")
          .select("okres")
          .eq("country", input.country)
          .neq("typ_javu", SNOW_JAV)
          .or(active)
          .not("okres", "is", null)
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to),
      MAX_REPORTS,
    );
    const counts: Record<string, number> = {};
    for (const { okres: key } of data) {
      if (!key) continue;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  });

/**
 * História hlásení za posledných 12 hodín (aktívne + archivované).
 * Slúži pre časovú os (6 h) a výber obdobia (3, 6, 12 h) na mape hlásení.
 */
export const listReportsHistory = createServerFn({ method: "GET" })
  .validator(countryInput)
  .handler(async ({ data: input }) => {
    const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
    const cutoff = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
    const cols =
      "id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_name, lat, lon, created_at, is_auto";
    const liveCols = `${cols}, valid_until, confirm_count, confirm_note`;
    const [live, archived] = await Promise.all([
      allRows(
        (from, to) =>
          supabase
            .from("reports")
            .select(liveCols)
            .eq("country", input.country)
            .neq("typ_javu", SNOW_JAV)
            .gte("created_at", cutoff)
            .order("created_at", { ascending: false })
            .order("id")
            .range(from, to),
        MAX_REPORTS,
      ),
      allRows(
        (from, to) =>
          supabase
            .from("reports_archive")
            .select(cols)
            .eq("country", input.country)
            .neq("typ_javu", SNOW_JAV)
            .gte("created_at", cutoff)
            .order("created_at", { ascending: false })
            .order("id")
            .range(from, to),
        MAX_REPORTS,
      ),
    ]);
    const byId = new Map<string, unknown>();
    for (const row of [...archived, ...live]) {
      const r = row as { id: string };
      byId.set(r.id, { ...(row as object), author_id: null });
    }
    return z
      .array(reportSchema)
      .parse([...byId.values()])
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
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
  country: z.enum(["SK", "CZ", "AT", "PL", "HU"]).optional(),
});

/** Nové hlásenie, aj od neprihláseného. */
export const createReport = createServerFn({ method: "POST" })
  .validator((input: unknown) => createReportSchema.parse(input))
  .handler(async ({ data }) => {
    // Autor sa berie z overeného prihlásenia, nikdy z údajov formulára.
    const request = getRequest();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { requestUser } = await import("./request-user.server");
    const { enforceRateLimit } = await import("./rate-limit.server");
    const author = await requestUser(request);
    const userId = author?.userId ?? null;
    await enforceRateLimit(supabaseAdmin, "report", request, userId);

    let authorName: string | null = null;
    if (author) {
      const [staff, { data: prof }] = await Promise.all([
        isStaff(author),
        author.supabase
          .from("profiles")
          .select("display_name, username")
          .eq("id", author.userId)
          .maybeSingle(),
      ]);
      authorName = reportAuthorName(staff, data.author_name, prof);
    }

    const values = {
      typ_javu: data.typ_javu,
      lokalita: data.lokalita,
      okres: data.okres?.trim() || null,
      text_hlasenia: data.text_hlasenia?.trim() || null,
      obrazok_url: ownPhotoUrl(
        data.obrazok_url,
        new URL(request?.url ?? "https://swsko.sk").origin,
      ),
      author_id: userId,
      author_name: authorName,
      lat: data.lat ?? null,
      lon: data.lon ?? null,
      country: data.country ?? "SK",
    };

    // Zapisuje len server; prehliadač na tabuľku právo nemá.
    const { data: row, error } = await supabaseAdmin
      .from("reports")
      .insert(values)
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    // Mrholenie, dážď či mrznúci dážď pri chlade na najbližšej stanici = riziko poľadovice pre celý okres.
    if (ICE_TRIGGER_JAV.includes(values.typ_javu) && values.country === "SK" && request) {
      try {
        const { detectIceRisk } = await import("./ice-risk.server");
        await detectIceRisk(supabaseAdmin, new URL(request.url).origin);
      } catch (riskError) {
        console.error("ice risk failed", riskError);
      }
    }

    // Upozorni používateľov z daného okresu a z priamo susediacich okresov.
    // Snehová pokrývka je meranie, nie výstraha: neposielame upozornenia.
    // Samotné mrholenie tiež nie – pri mraze odíde varovanie pred poľadovicou.
    // Push a zvonček len z hlásení prihlásených používateľov a len pre javy z ponuky –
    // anonymné hlásenie s vlastným textom nesmie rozoslať upozornenie ľuďom.
    if (
      values.okres &&
      userId &&
      JAV_TYPES.includes(values.typ_javu) &&
      values.typ_javu !== SNOW_JAV &&
      values.typ_javu !== DRIZZLE_JAV
    ) {
      try {
        const country = (values.country ?? "SK") as "SK" | "CZ" | "AT" | "PL" | "HU";
        const url = country === "SK" ? "/hlasenia" : `/${country.toLowerCase()}/hlasenia`;
        const title = `${values.typ_javu} v okrese ${values.okres}${country === "SK" ? "" : ` (${country})`}`;
        const body = values.lokalita
          ? `Nahlásené v lokalite ${values.lokalita}.`
          : "Nové hlásenie od používateľa.";
        const { selectSubscribers, claimPushSlot } = await import("@/lib/push-targeting.server");
        // viac hlásení toho istého javu z okresu (napr. krupobitie) = jeden záznam v zvončeku a jeden push za 30 min
        const claimed = await claimPushSlot(
          supabaseAdmin,
          `${country}:report:${values.okres}:${values.typ_javu}`,
          30,
        );
        if (claimed) {
          await supabaseAdmin.from("notifications").insert({
            type: "report",
            title,
            body,
            url,
          });
        }
        const subs = claimed
          ? await selectSubscribers(supabaseAdmin, "report", values.okres, {
              country,
              excludeUserId: userId,
            })
          : [];
        if (subs.length) {
          const { sendPushToAll } = await import("@/lib/notifications.server");
          const { removed } = await sendPushToAll(
            subs,
            { title, body, url },
            { area: values.okres ?? title },
          );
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
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: deleted, error } = await context.supabase
      .from("reports")
      .delete()
      .eq("id", data.id)
      .select("id");
    if (error) throw error;
    // staršie hlásenie je už len v archíve; odtiaľ ho smie zmazať iba admin alebo moderátor
    if (!deleted?.length && !(await isStaff(context)))
      throw new Error("Hlásenie neexistuje alebo nemáte oprávnenie ho vymazať.");
    // zmazané hlásenie databáza sama odloží do archívu, v histórii sa však už nemá ukázať
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: archived, error: archiveError } = await supabaseAdmin
      .from("reports_archive")
      .delete()
      .eq("id", data.id)
      .select("id");
    if (archiveError) throw archiveError;
    if (!deleted?.length && !archived?.length) throw new Error("Hlásenie neexistuje.");
    return { ok: true };
  });

/** Hlásenia snehovej pokrývky za posledných SNOW_WINDOW_HOURS hodín (stránka /snehova-pokryvka). */
export const listSnowReports = createServerFn({ method: "GET" })
  .validator(countryInput)
  .handler(async ({ data: input }) => {
    const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
    const cutoff = new Date(Date.now() - SNOW_WINDOW_HOURS * 60 * 60 * 1000).toISOString();
    const { data: rows, error } = await supabase
      .from("reports")
      .select(
        "id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_name, lat, lon, created_at, is_auto",
      )
      .eq("country", input.country)
      .eq("typ_javu", SNOW_JAV)
      .gte("created_at", cutoff)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return z.array(reportSchema).parse(rows ?? []);
  });

/**
 * „Stále trvá": prihlásený používateľ potvrdí hmlu alebo poľadovicu a hlásenie
 * sa predĺži o 45 minút (najviac po strop javu). Ďalšie potvrdenie do 10 minút sa ignoruje.
 */
export const confirmReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { extendedUntil } = await import("./report-validity");
    const { data: r, error } = await supabaseAdmin
      .from("reports")
      .select("id, typ_javu, created_at, valid_until, confirm_count, confirmed_at")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!r) throw new Error("Hlásenie už neplatí.");
    const now = Date.now();
    if (r.confirmed_at && now - new Date(r.confirmed_at).getTime() < 10 * 60 * 1000) {
      return { extended: false, valid_until: r.valid_until };
    }
    const until = extendedUntil(r, now);
    if (!until) return { extended: false, valid_until: r.valid_until };
    const valid_until = new Date(until).toISOString();
    const { error: upErr } = await supabaseAdmin
      .from("reports")
      .update({
        valid_until,
        confirmed_at: new Date(now).toISOString(),
        confirm_count: r.confirm_count + 1,
        confirm_note: "Stále platí – potvrdené používateľom",
      })
      .eq("id", r.id);
    if (upErr) throw upErr;
    return { extended: true, valid_until };
  });
