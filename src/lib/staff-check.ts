import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Má prihlásený používateľ rolu admin alebo moderátor? (Pre serverové funkcie za requireSupabaseAuth.) */
export async function isStaff(context: {
  supabase: SupabaseClient<Database>;
  userId: string;
}): Promise<boolean> {
  const [admin, moderator] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "moderator" }),
  ]);
  return admin.data === true || moderator.data === true;
}

/** Zastaví serverovú funkciu, ak ju nevolá admin. */
export async function assertAdmin(context: Parameters<typeof isStaff>[0]): Promise<void> {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (data !== true) throw new Error("Nemáš oprávnenie.");
}

/** Zastaví serverovú funkciu, ak ju nevolá admin ani moderátor. */
export async function assertStaff(context: Parameters<typeof isStaff>[0]): Promise<void> {
  if (!(await isStaff(context))) throw new Error("Nemáš oprávnenie.");
}
