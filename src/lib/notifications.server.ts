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

/**
 * Sends a web-push message to every stored subscription.
 * Removes subscriptions rejected by the push service (404/410).
 */
export async function sendPushToAll(
  subs: PushRow[],
  content: PushContent,
): Promise<{ sent: number; removed: string[] }> {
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
        { data: JSON.stringify(content), options: { ttl: 3600 } },
        {
          endpoint: s.endpoint,
          expirationTime: null,
          keys: { p256dh: s.p256dh, auth: s.auth },
        },
        vapid,
      );
      const res = await fetch(s.endpoint, payload as unknown as RequestInit);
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
