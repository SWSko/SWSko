import { buildPushPayload } from "@block65/webcrypto-web-push";

export type PushRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

export type PushContent = {
  title: string;
  body: string;
  url: string;
};

export type PushOptions = {
  /** high = doručiť hneď aj v úspornom režime telefónu (počasie); normal = redakčný obsah */
  urgency?: "high" | "normal";
  /** ako dlho má push služba správu držať, kým je telefón offline (s) */
  ttl?: number;
};

/**
 * Sends a web-push message to every stored subscription.
 * Removes subscriptions rejected by the push service (404/410).
 */
export async function sendPushToAll(
  subs: PushRow[],
  content: PushContent,
  options: PushOptions = {},
): Promise<{ sent: number; removed: string[] }> {
  // upozornenie na počasie má zmysel len krátko a musí prísť hneď
  const urgency = options.urgency ?? "high";
  const ttl = options.ttl ?? 1800;
  const vapid = {
    subject: process.env["VAPID_SUBJECT"] || "mailto:info@swsko.sk",
    publicKey: process.env["VAPID_PUBLIC_KEY"] ?? "",
    privateKey: process.env["VAPID_PRIVATE_KEY"] ?? "",
  };
  if (!vapid.publicKey || !vapid.privateKey) return { sent: 0, removed: [] };

  const removed: string[] = [];
  let sent = 0;

  const results = await Promise.allSettled(
    subs.map(async (s) => {
      const payload = await buildPushPayload(
        { data: JSON.stringify(content), options: { ttl } },
        {
          endpoint: s.endpoint,
          expirationTime: null,
          keys: { p256dh: s.p256dh, auth: s.auth },
        },
        vapid,
      );
      const init = payload as unknown as RequestInit;
      const headers = new Headers(init.headers);
      headers.set("Urgency", urgency);
      const res = await fetch(s.endpoint, { ...init, headers });
      if (res.status === 404 || res.status === 410) {
        removed.push(s.id);
      } else if (res.ok) {
        sent += 1;
      } else {
        console.error(`Push failed [${res.status}] for ${s.endpoint.slice(0, 60)}`);
      }
    }),
  );
  for (const r of results) {
    if (r.status === "rejected") console.error("Push error", r.reason);
  }
  return { sent, removed };
}
