import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Overí, že prihlásený používateľ je admin alebo moderátor. Inak vyhodí chybu. */
export async function assertStaff(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<void> {
  const [admin, moderator] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "moderator" }),
  ]);
  if (!admin.data && !moderator.data) throw new Error("Forbidden");
}
