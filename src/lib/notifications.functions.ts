import { createServerFn } from "@tanstack/react-start";
import { PUSH_TITLE_MAX, type PublishPushResult } from "@/lib/push-result";
import { z } from "zod";
import { deviceLabel, pushServiceLabel } from "@/lib/device-label";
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
  .validator((input: unknown) => idSchema.parse(input))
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
  .validator((input: unknown) => subscriptionSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // popis zariadenia („Android · Chrome“), aby ho človek v profile rozoznal
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const userAgent = (getRequestHeader("user-agent") ?? "").slice(0, 400);
    const label = deviceLabel(userAgent);
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      {
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
        ...(userAgent ? { user_agent: userAgent } : {}),
        ...(label ? { device_label: label } : {}),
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
  .validator((input: unknown) => z.object({ endpoint: z.string().url().max(1000) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", data.endpoint);
    if (error) {
      console.error("unsubscribePush", error.message);
      throw new Error("Odber sa nepodarilo zrušiť.");
    }
    return { ok: true };
  });

/**
 * Testovacia správa na konkrétny odber (endpoint musí byť uložený).
 * Používa sa hneď po zapnutí upozornení, aby človek videl, že fungujú.
 */
export const sendTestPushToEndpoint = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ endpoint: z.string().url().max(1000) }).parse(input))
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

const optionalEndpoint = z.object({ endpoint: z.string().url().max(1000).optional() });

/**
 * Testovacie upozornenie prihlásenému používateľovi na všetky zariadenia
 * pripojené k jeho účtu. Nič nepripája: ak zariadenie, z ktorého test
 * spúšťa, k účtu pripojené nie je, vráti to v `thisDevice`.
 */
export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => optionalEndpoint.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", context.userId);
    if (error) {
      console.error("sendTestPush", error.message);
      throw new Error("Testovacie upozornenie sa nepodarilo odoslať");
    }
    const devices = rows ?? [];
    const thisDevice = data.endpoint ? devices.some((r) => r.endpoint === data.endpoint) : null;
    if (!devices.length) return { sent: 0, devices: 0, failed: 0, thisDevice };
    const { sendPushToAll } = await import("@/lib/notifications.server");
    const { sent, removed } = await sendPushToAll(devices, {
      title: "Testovacie upozornenie",
      body: "Toto je skúšobná správa — upozornenia ti fungujú správne.",
      url: "/profil",
    });
    if (removed.length) await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
    return { sent, devices: devices.length, failed: devices.length - sent, thisDevice };
  });

/** Zariadenia s upozorneniami pripojené k účtu prihláseného používateľa. */
export const listPushDevices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => optionalEndpoint.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, device_label, created_at, last_success_at, last_error_at, last_error")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) {
      console.error("listPushDevices", error.message);
      throw new Error("Zariadenia sa nepodarilo načítať");
    }
    // adresa odberu ostáva na serveri – prehliadaču stačí vedieť, ktorý riadok je on
    return (rows ?? []).map((r) => ({
      id: r.id,
      label: r.device_label ?? pushServiceLabel(r.endpoint),
      createdAt: r.created_at,
      lastSuccessAt: r.last_success_at,
      lastErrorAt: r.last_error_at,
      lastError: r.last_error,
      current: !!data.endpoint && r.endpoint === data.endpoint,
    }));
  });

/** Odoberie zariadenie z účtu – zmazať sa dá len vlastný odber. */
export const removePushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) {
      console.error("removePushDevice", error.message);
      throw new Error("Zariadenie sa nepodarilo odobrať");
    }
    return { ok: true };
  });

/**
 * Po odhlásení odpojí odber zariadenia od účtu – upozornenia chodia len
 * prihláseným, odhlásené zariadenie už nič nedostane. (Odpojiť sa dá len
 * vlastný odber – endpoint pozná iba prehliadač, ktorý ho vytvoril.)
 */
export const unlinkPushSubscription = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ endpoint: z.string().url().max(1000) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .update({ user_id: null })
      .eq("endpoint", data.endpoint);
    if (error) {
      console.error("unlinkPushSubscription", error.message);
      throw new Error("Zariadenie sa nepodarilo odpojiť.");
    }
    return { ok: true };
  });

/** Links an existing subscription to the signed-in user so preferences apply. */
export const linkPushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({ endpoint: z.string().url().max(1000) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: linked, error } = await supabaseAdmin
      .from("push_subscriptions")
      .update({ user_id: context.userId })
      .eq("endpoint", data.endpoint)
      .select("id");
    // bez priradenia k účtu by zariadeniu nič nechodilo, preto to nesmie prejsť potichu
    if (error || !linked?.length) {
      console.error("linkPushSubscription", error?.message ?? "odber neexistuje");
      throw new Error("Zariadenie sa nepodarilo pripojiť k účtu.");
    }
    return { ok: true };
  });

/** Staff-only: stores a notification and pushes it to all subscribers. */
export const publishNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        type: z.enum(["forecast", "flash", "article"]),
        /** flash „nebezpečenstvo“ prejde aj tichými hodinami (ak to používateľ povolil) */
        severe: z.boolean().optional(),
        title: z.string().min(3).max(PUSH_TITLE_MAX),
        body: z.string().max(300).optional().nullable(),
        url: z.string().min(1).max(300),
        /** flash pre jednu krajinu: push len tým, ktorí majú upozornenia z tejto krajiny */
        country: z.enum(["SK", "CZ", "AT", "PL", "HU"]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<PublishPushResult> => {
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
    if (subs.length === 0) return { devices: 0, sent: 0, queued: 0 };

    const { sendPushToAll } = await import("@/lib/notifications.server");
    const { sent, removed, queued } = await sendPushToAll(
      subs,
      { title: data.title, body: data.body ?? "", url: data.url },
      // Vysoká priorita: s bežnou Android v úspornom režime správu zdrží.
      // Flash news je počasie „teraz“, po troch hodinách už nemá zmysel.
      { urgency: "high", ttl: (data.type === "flash" ? 3 : 24) * 3600 },
    );
    if (removed.length > 0) {
      await supabaseAdmin.from("push_subscriptions").delete().in("id", removed);
    }
    return { devices: subs.length, sent, queued };
  });
