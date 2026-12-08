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
  .inputValidator((input: unknown) =>
    z.object({ confirm: z.literal(DELETE_CONFIRM_WORD) }).parse(input),
  )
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

    // odbery upozornení – zariadenie už nič nedostane
    await supabaseAdmin.from("push_subscriptions").delete().eq("user_id", userId);
    // hlásenia ostávajú pre ostatných na mape, ale bez mena
    await supabaseAdmin
      .from("reports")
      .update({ author_name: "Anonym" })
      .eq("author_id", userId);

    // profil, roly a diskusné príspevky sa zmažú spolu s účtom (ON DELETE CASCADE)
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) {
      console.error("deleteMyAccount", error.message);
      throw new Error("Účet sa nepodarilo zmazať. Skús to znova alebo napíš na info@swsko.sk.");
    }
    return { ok: true as const };
  });
