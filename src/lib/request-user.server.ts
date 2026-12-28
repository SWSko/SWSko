import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Overí prihlásenie z hlavičky; null pre neprihláseného alebo neplatný token. */
export async function requestUser(request: Request | undefined) {
  const header = request?.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (token.split(".").length !== 3) return null;
  const options = { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } };
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  const { data, error } = await createClient<Database>(url, key, options).auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || !userId) return null;
  return {
    userId,
    supabase: createClient<Database>(url, key, {
      ...options,
      global: { headers: { Authorization: `Bearer ${token}` } },
    }),
  };
}
