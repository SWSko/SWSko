import {
  PUSH_BATCH,
  attemptPush,
  inPool,
  loadVapid,
  type PushContent,
  type PushDelivery,
  type PushRow,
} from "./notifications.server";

const INSERT_CHUNK = 1000;

/**
 * Uloží upozornenie pre odbery, ktoré sa nezmestili do okamžitej dávky.
 * Položka platí len tak dlho ako samotná push správa – oneskorené upozornenie
 * na počasie už nemá zmysel posielať.
 */
export async function enqueuePush(
  subs: PushRow[],
  content: PushContent,
  options: PushDelivery,
): Promise<number> {
  if (subs.length === 0) return 0;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const expiresAt = new Date(Date.now() + options.ttl * 1000).toISOString();
  let queued = 0;
  for (let i = 0; i < subs.length; i += INSERT_CHUNK) {
    const rows = subs.slice(i, i + INSERT_CHUNK).map((s) => ({
      subscription_id: s.id,
      content: { title: content.title, body: content.body, url: content.url },
      urgency: options.urgency,
      ttl: options.ttl,
      expires_at: expiresAt,
    }));
    const { error } = await supabaseAdmin.from("push_queue").insert(rows);
    if (error) console.error("enqueuePush", error.message);
    else queued += rows.length;
  }
  return queued;
}

function asContent(value: unknown): PushContent | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const title = row["title"];
  const url = row["url"];
  if (typeof title !== "string" || typeof url !== "string") return null;
  const body = row["body"];
  return { title, body: typeof body === "string" ? body : "", url };
}

/**
 * Odošle jednu dávku z fronty. Doručené a trvalo odmietnuté položky zmaže,
 * neplatné odbery (404/410) zmaže aj zo zoznamu odberov, dočasné zlyhania
 * nechá vo fronte na ďalší pokus.
 */
export async function drainPushQueue(): Promise<Record<string, unknown>> {
  const vapid = loadVapid();
  if (!vapid) return { claimed: 0, sent: 0, removed: 0, retry: 0, quiet: true };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("claim_push_queue", { _limit: PUSH_BATCH });
  if (error) throw new Error(`claim_push_queue: ${error.message}`);
  const rows = data ?? [];
  if (rows.length === 0) return { claimed: 0, sent: 0, removed: 0, retry: 0, quiet: true };

  const outcomes = await inPool(rows, async (row) => {
    const content = asContent(row.content);
    if (!content) return { outcome: "rejected" as const };
    return attemptPush(
      { id: row.subscription_id, endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth },
      content,
      vapid,
      { urgency: row.urgency === "normal" ? "normal" : "high", ttl: row.ttl },
    );
  });

  const done: number[] = [];
  const gone = new Set<string>();
  const sentIds: string[] = [];
  const errors: { id: string; error: string }[] = [];
  let sent = 0;
  let retry = 0;
  outcomes.forEach((attempt, i) => {
    const row = rows[i];
    if (!row) return;
    const outcome = attempt.outcome;
    if (outcome === "sent") sentIds.push(row.subscription_id);
    else if (outcome !== "gone" && attempt.error)
      errors.push({ id: row.subscription_id, error: attempt.error });
    if (outcome === "retry") {
      retry += 1;
      return;
    }
    done.push(row.id);
    if (outcome === "sent") sent += 1;
    if (outcome === "gone") gone.add(row.subscription_id);
  });

  if (done.length > 0) await supabaseAdmin.from("push_queue").delete().in("id", done);
  if (gone.size > 0)
    await supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .in("id", [...gone]);

  const { notePushResult } = await import("./push-budget.server");
  if (!notePushResult(null, sentIds, errors)) {
    const { recordPushOutcomes } = await import("./push-log.server");
    await recordPushOutcomes(sentIds, errors);
  }

  return { claimed: rows.length, sent, removed: gone.size, retry };
}
