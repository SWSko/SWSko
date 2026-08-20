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

/** Kľúč intervalu automatického uverejňovania (v minútach). */
export const FB_INTERVAL_KEY = "fb_auto_interval_minutes";
/** Kľúč s časom posledného automatického príspevku. */
export const FB_LAST_POST_KEY = "fb_auto_last_post";

/** Povolené intervaly (minúty). */
export const FB_INTERVALS = [30, 60, 120, 180, 360] as const;

/** Interval automatického uverejňovania v minútach (predvolene 30). */
export async function getFacebookAutoInterval(): Promise<number> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", FB_INTERVAL_KEY)
      .maybeSingle();
    const n = Number(data?.value);
    return FB_INTERVALS.includes(n as (typeof FB_INTERVALS)[number]) ? n : 30;
  } catch {
    return 30;
  }
}

/** Zistí, či od posledného automatického príspevku uplynul zvolený interval. */
export async function isFacebookIntervalDue(): Promise<{ due: boolean; interval: number }> {
  const interval = await getFacebookAutoInterval();
  if (interval <= 30) return { due: true, interval };
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", FB_LAST_POST_KEY)
      .maybeSingle();
    const last = typeof data?.value === "string" ? Date.parse(data.value) : NaN;
    if (!Number.isFinite(last)) return { due: true, interval };
    const elapsed = (Date.now() - last) / 60000;
    // 5-minútová tolerancia, aby sa beh o celej/pol nepreskočil
    return { due: elapsed >= interval - 5, interval };
  } catch {
    return { due: true, interval };
  }
}

/** Zapíše čas posledného automatického príspevku. */
export async function markFacebookPublished(): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("site_settings").upsert({
      key: FB_LAST_POST_KEY,
      value: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  } catch {
    /* ignore */
  }
}
