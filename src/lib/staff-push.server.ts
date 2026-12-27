import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { PushContent, PushOptions } from "./notifications.server";

/** Push len adminom a moderátorom (do zvončeka sa nezapisuje, ten vidí každý návštevník). */
export async function pushToStaff(
  admin: SupabaseClient<Database>,
  content: PushContent,
  options: PushOptions,
): Promise<void> {
  const { data: roles, error } = await admin
    .from("user_roles")
    .select("user_id")
    .in("role", ["admin", "moderator"]);
  if (error) throw error;
  const ids = [...new Set((roles ?? []).map((r) => r.user_id))];
  if (!ids.length) return;
  const { data: subs, error: subsError } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("user_id", ids);
  if (subsError) throw subsError;
  if (!subs?.length) return;
  const { sendPushToAll } = await import("./notifications.server");
  const { removed } = await sendPushToAll(subs, content, options);
  if (removed.length) await admin.from("push_subscriptions").delete().in("id", removed);
}
