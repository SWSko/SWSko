/**
 * Server-side housekeeping: removes expired flash news and stale notifications
 * so the bell never shows items that already disappeared from the site.
 */
const REPORT_TTL_MS = 45 * 60 * 1000;
/** Zvonček uchováva upozornenia najviac 24 hodín. */
const NOTIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

let lastRun = 0;

export async function purgeExpired(): Promise<void> {
  const now = Date.now();
  if (now - lastRun < 60_000) return;
  lastRun = now;

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Expired flash news are deleted for good (hidden from admin too).
    await supabaseAdmin
      .from("flash_news")
      .delete()
      .not("expires_at", "is", null)
      .lt("expires_at", new Date(now).toISOString());

    // 2. Report notifications live exactly as long as reports on the map.
    await supabaseAdmin
      .from("notifications")
      .delete()
      .eq("type", "report")
      .lt("created_at", new Date(now - REPORT_TTL_MS).toISOString());

    // 2b. Any notification older than 24 hours disappears from the bell.
    await supabaseAdmin
      .from("notifications")
      .delete()
      .lt("created_at", new Date(now - NOTIFICATION_TTL_MS).toISOString());

    // 3. Flash notifications without a still-valid flash news entry.
    const { data: flashNotifs } = await supabaseAdmin
      .from("notifications")
      .select("id, body")
      .eq("type", "flash");
    if (flashNotifs && flashNotifs.length > 0) {
      const { data: activeFlash } = await supabaseAdmin
        .from("flash_news")
        .select("message")
        .eq("is_active", true);
      const messages = (activeFlash ?? []).map((f) => f.message ?? "");
      const orphaned = flashNotifs
        .filter((n) => {
          const body = (n.body ?? "").trim();
          if (!body) return false;
          return !messages.some((m) => m.startsWith(body) || body.startsWith(m));
        })
        .map((n) => n.id);
      if (orphaned.length > 0) {
        await supabaseAdmin.from("notifications").delete().in("id", orphaned);
      }
    }
  } catch (error) {
    console.error("purgeExpired failed", error);
  }
}
