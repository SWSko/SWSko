/** Prepínač automatického uverejňovania na Facebook (admin). */
export const FB_AUTO_KEY = "fb_auto_enabled";

/** Zistí, či je automatické uverejňovanie zapnuté (predvolene áno). */
export async function isFacebookAutoEnabled(): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", FB_AUTO_KEY)
      .maybeSingle();
    if (data?.value === false || data?.value === "false") return false;
    return true;
  } catch {
    return true;
  }
}
