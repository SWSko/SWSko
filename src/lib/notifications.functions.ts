import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  url: string;
  created_at: string;
};

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(1000),
  p256dh: z.string().min(10).max(500),
  auth: z.string().min(4).max(500),
});

const idSchema = z.object({ id: z.string().uuid() });

/** Upozornenie na hlásenie žije rovnako dlho ako hlásenie na mape. */
const REPORT_TTL_MS = 45 * 60 * 1000;
/** Zvonček uchováva upozornenia najviac 24 hodín. */
const NOTIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

export const getPushPublicKey = createServerFn({ method: "GET" }).handler(async () => ({
  key: process.env["VAPID_PUBLIC_KEY"] ?? "",
}));

export const listNotifications = createServerFn({ method: "GET" }).handler(
  async (): Promise<NotificationItem[]> => {
    const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
    const now = Date.now();
    const { data, error } = await supabase
      .from("notifications")
      .select("id, type, title, body, url, created_at")
      // Čistenie beží v plánovači; čítanie preto samo vynechá to, čo už vypršalo.
      .gte("created_at", new Date(now - NOTIFICATION_TTL_MS).toISOString())
      .or(`type.neq.report,created_at.gte.${new Date(now - REPORT_TTL_MS).toISOString()}`)
      .order("created_at", { ascending: false })
      .limit(15);
    if (error) {
      console.error("listNotifications", error.message);
      return [];
    }
    return data ?? [];
  },
);

export const deleteNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => idSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const { data: isMod } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "moderator",
    });
    if (!isAdmin && !isMod) throw new Error("Forbidden");

    const { error } = await context.supabase.from("notifications").delete().eq("id", data.id);
    if (error) {
      console.error("deleteNotification", error.message);
      throw new Error("Upozornenie sa nepodarilo vymazať");
    }
    return { ok: true };
  });

export const subscribePush = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => subscriptionSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      {
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
      },
      { onConflict: "endpoint" },
    );
    if (error) {
      console.error("subscribePush", error.message);
      throw new Error("Odber sa nepodarilo uložiť");
    }
    return { ok: true };
  });

export const unsubscribePush = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ endpoint: z.string().url().max(1000) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", data.endpoint);
    return { ok: true };
  });

/**
 * Testovacia správa na konkrétny odber (endpoint musí byť uložený).
 * Používa sa hneď po zapnutí upozornení, aby človek videl, že fungujú.
 */
export const sendTestPushToEndpoint = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ endpoint: z.string().url().max(1000) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("endpoint", data.endpoint)
      .limit(1);
    if (error || !rows?.length) return { sent: 0 };
    const { sendPushToAll } = await import("@/lib/notifications.server");
    const { sent } = await sendPushToAll(rows, {
      title: "Upozornenia sú zapnuté",
      body: "Odteraz ti príde správa o búrkach a nebezpečnom počasí vo tvojom okolí.",
      url: "/",
    });
    return { sent };
  });

/** Testovacie upozornenie prihlásenému používateľovi na všetky jeho zariadenia. */
export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({}).passthrough().parse(input ?? {}))
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", context.userId);
    if (error) {
      console.error("sendTestPush", error.message);
      throw new Error("Testovacie upozornenie sa nepodarilo odoslať");
    }
    if (!rows?.length) return { sent: 0 };
    const { sendPushToAll } = await import("@/lib/notifications.server");
    const { sent } = await sendPushToAll(rows, {
      title: "Testovacie upozornenie",
      body: "Toto je skúšobná správa — upozornenia ti fungujú správne.",
      url: "/profil",
    });
    return { sent };
  });

/**
 * Po odhlásení odpojí odber zariadenia od účtu – upozornenia chodia len
 * prihláseným, odhlásené zariadenie už nič nedostane. (Odpojiť sa dá len
 * vlastný odber – endpoint pozná iba prehliadač, ktorý ho vytvoril.)
 */
export const unlinkPushSubscription = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ endpoint: z.string().url().max(1000) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("push_subscriptions").update({ user_id: null }).eq("endpoint", data.endpoint);
    return { ok: true };
  });

/** Links an existing subscription to the signed-in user so preferences apply. */
export const linkPushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ endpoint: z.string().url().max(1000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("push_subscriptions")
      .update({ user_id: context.userId })
      .eq("endpoint", data.endpoint);
    return { ok: true };
  });

/** Staff-only: stores a notification and pushes it to all subscribers. */
export const publishNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        type: z.enum(["forecast", "flash", "article"]),
        /** flash „nebezpečenstvo“ prejde aj tichými hodinami (ak to používateľ povolil) */
        severe: z.boolean().optional(),
        title: z.string().min(3).max(160),
        body: z.string().max(300).optional().nullable(),
        url: z.string().min(1).max(300),
        /** flash pre jednu krajinu: push len tým, ktorí majú upozornenia z tejto krajiny */
        country: z.enum(["SK", "CZ", "AT", "PL", "HU"]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    const { data: isMod } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "moderator",
    });
    if (!isAdmin && !isMod) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("notifications").insert({
      type: data.type,
      title: data.title,
      body: data.body ?? null,
      url: data.url,
    });
    if (error) {
      console.error("publishNotification insert", error.message);
      throw new Error("Upozornenie sa nepodarilo uložiť");
    }

    const { selectSubscribers } = await import("@/lib/push-targeting.server");
    const subs = await selectSubscribers(supabaseAdmin, data.type, null, {
      severe: data.severe === true,
      country: data.country,
      countryOnly: data.country !== undefined,
    });
    if (subs.length === 0) return { sent: 0 };

    const { sendPushToAll } = await import("@/lib/notifications.server");
    const { sent, removed } = await sendPushToAll(
      subs,
      { title: data.title, body: data.body ?? "", url: data.url },
      // flash news je počasie „teraz“ – musí prísť hneď aj v úspornom režime telefónu
      data.type === "flash" ? { urgency: "high", ttl: 3 * 3600 } : { urgency: "normal", ttl: 24 * 3600 },
    );
    if (removed.length > 0) {
      await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
    }
    return { sent };
  });
