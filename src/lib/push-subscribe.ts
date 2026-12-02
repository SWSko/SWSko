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

/** Posledná chyba pri zapínaní (krok a správa) – zobrazí sa v hláške, aby sa dala nahlásiť. */
export let lastPushError = "";

/**
 * Zapne push upozornenia: povolenie, odber, uloženie na server
 * a testovacia správa „Upozornenia sú zapnuté".
 */
export async function enablePushNotifications(): Promise<"on" | "denied" | "error"> {
  lastPushError = "";
  if (!pushSupported()) {
    lastPushError = "podpora: chýba serviceWorker/PushManager/Notification";
    return "error";
  }
  let step = "service worker";
  try {
    const reg = await navigator.serviceWorker.register("/push-sw.js");
    const existing = await reg.pushManager.getSubscription();
    if (existing) return "on";

    step = "povolenie";
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return "denied";

    step = "kľúč servera";
    const { key } = await getPushPublicKey();
    if (!key) {
      lastPushError = "kľúč servera: prázdny";
      return "error";
    }

    step = "odber";
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key),
    });
    const json = sub.toJSON() as { keys?: { p256dh?: string; auth?: string } };
    step = "uloženie";
    await subscribePush({
      data: {
        endpoint: sub.endpoint,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
      },
    });
    await linkPushSubscription({ data: { endpoint: sub.endpoint } }).catch(() => {});
    await sendTestPushToEndpoint({ data: { endpoint: sub.endpoint } }).catch(() => {});
    return "on";
  } catch (err) {
    console.error("enablePushNotifications", err);
    const e = err as { name?: string; message?: string };
    lastPushError = `${step}: ${e?.name ?? ""} ${e?.message ?? String(err)}`.trim().slice(0, 200);
    return "error";
  }
}
