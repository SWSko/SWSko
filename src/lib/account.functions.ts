import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Text, ktorý musí používateľ napísať na potvrdenie zmazania účtu. */
export const DELETE_CONFIRM_WORD = "ZMAZAŤ";

/**
 * Zmaže účet prihláseného používateľa (GDPR): odbery upozornení, profil,
 * diskusné príspevky a účet. Hlásenia počasia ostanú na mape anonymne.
 * Účty personálu sa takto mazať nedajú (sú na ne naviazané články a heslá).
 */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ confirm: z.literal(DELETE_CONFIRM_WORD) }).parse(input))
  .handler(async ({ context }) => {
    const userId = context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if ((roles ?? []).some((r) => r.role === "admin" || r.role === "moderator")) {
      throw new Error("Účet admina alebo moderátora sa nedá zmazať tu. Napíš na info@swsko.sk.");
    }

    const failed = (what: string, message: string): never => {
      console.error("deleteMyAccount", what, message);
      throw new Error("Účet sa nepodarilo zmazať. Skús to znova alebo napíš na info@swsko.sk.");
    };

    // Najprv osobné údaje mimo účtu. Keď niečo zlyhá, účet ostane a dá sa to zopakovať.
    // odbery upozornení – zariadenie už nič nedostane
    const push = await supabaseAdmin.from("push_subscriptions").delete().eq("user_id", userId);
    if (push.error) failed("push", push.error.message);
    // hlásenia ostávajú pre ostatných na mape, ale bez mena
    const reports = await supabaseAdmin
      .from("reports")
      .update({ author_name: "Anonym" })
      .eq("author_id", userId);
    if (reports.error) failed("reports", reports.error.message);
    // staršie hlásenia v archíve (stĺpec author_id pridáva migrácia 0031)
    const archive = await supabaseAdmin
      .from("reports_archive")
      .update({ author_name: "Anonym" })
      .eq("author_id" as "id", userId);
    if (archive.error && archive.error.code !== "42703") failed("archive", archive.error.message);
    // e-mail pri nahlásených chybách webu
    const { data: account, error: accountError } =
      await supabaseAdmin.auth.admin.getUserById(userId);
    if (accountError) failed("account", accountError.message);
    const email = account.user?.email;
    if (email) {
      const bugs = await supabaseAdmin
        .from("bug_reports")
        .update({ email: null })
        .ilike("email", email.replace(/[\\%_]/g, "\\$&"));
      if (bugs.error) failed("bug_reports", bugs.error.message);
    }

    // profil, roly a diskusné príspevky sa zmažú spolu s účtom (ON DELETE CASCADE)
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) failed("user", error.message);
    return { ok: true as const };
  });
