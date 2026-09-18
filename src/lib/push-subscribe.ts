import { useServerFn } from "@tanstack/react-start";
import {
  getPushPublicKey,
  subscribePush,
  linkPushSubscription,
  sendTestPushToEndpoint,
} from "@/lib/notifications.functions";

export function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.register("/push-sw.js");
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Zapne push upozornenia: povolenie, odber, uloženie na server
 * a testovacia správa „Upozornenia sú zapnuté".
 */
export async function enablePushNotifications(): Promise<"on" | "denied" | "error"> {
  if (!pushSupported()) return "error";
  try {
    const reg = await navigator.serviceWorker.register("/push-sw.js");
    const existing = await reg.pushManager.getSubscription();
    if (existing) return "on";

    const permission = await Notification.requestPermission();
    if (permission !== "granted") return "denied";

    const fetchKey = useServerFn(getPushPublicKey);
    const subscribe = useServerFn(subscribePush);
    const linkPush = useServerFn(linkPushSubscription);
    const testPush = useServerFn(sendTestPushToEndpoint);

    const { key } = await fetchKey();
    if (!key) return "error";

    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key),
    });
    const json = sub.toJSON() as { keys?: { p256dh?: string; auth?: string } };
    await subscribe({
      data: {
        endpoint: sub.endpoint,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
      },
    });
    await linkPush({ data: { endpoint: sub.endpoint } }).catch(() => {});
    await testPush({ data: { endpoint: sub.endpoint } }).catch(() => {});
    return "on";
  } catch (err) {
    console.error("enablePushNotifications", err);
    return "error";
  }
}
