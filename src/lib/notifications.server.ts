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

export type PushDelivery = {
  /** high = doručiť hneď aj v úspornom režime telefónu (počasie); normal = redakčný obsah */
  urgency: "high" | "normal";
  /** ako dlho má push služba správu držať, kým je telefón offline (s) */
  ttl: number;
};

export type PushOptions = Partial<PushDelivery> & {
  /** okres alebo oblasť, ktorej sa upozornenie týka – ide do záznamu úlohy */
  area?: string;
};

/**
 * Koľko push správ odíde v jednom behu servera. Server má strop na počet
 * odchádzajúcich požiadaviek na jeden beh a rátajú sa doň aj dopyty do
 * databázy, preto ostáva rezerva.
 */
export const PUSH_BATCH = 40;
/** Viac ako 6 súbežných spojení server aj tak nepustí – zvyšok by len čakal. */
const POOL = 6;

/** sent = doručené, gone = odber už neplatí (zmazať), rejected = trvalá chyba, retry = skúsiť neskôr */
export type PushOutcome = "sent" | "gone" | "rejected" | "retry";

type Vapid = { subject: string; publicKey: string; privateKey: string };

export function loadVapid(): Vapid | null {
  const vapid = {
    subject: process.env["VAPID_SUBJECT"] || "mailto:info@swsko.sk",
    publicKey: process.env["VAPID_PUBLIC_KEY"] ?? "",
    privateKey: process.env["VAPID_PRIVATE_KEY"] ?? "",
  };
  return vapid.publicKey && vapid.privateKey ? vapid : null;
}

export type PushAttempt = { outcome: PushOutcome; error?: string };

/** Zašifruje a odošle jednu push správu na jeden odber; pri neúspechu vráti aj dôvod. */
export async function attemptPush(
  s: PushRow,
  content: PushContent,
  vapid: Vapid,
  options: PushDelivery,
): Promise<PushAttempt> {
  let init: RequestInit;
  try {
    const payload = await buildPushPayload(
      { data: JSON.stringify(content), options: { ttl: options.ttl } },
      {
        endpoint: s.endpoint,
        expirationTime: null,
        keys: { p256dh: s.p256dh, auth: s.auth },
      },
      vapid,
    );
    init = payload as unknown as RequestInit;
  } catch (error) {
    console.error("Push error", error);
    return { outcome: "rejected", error: "Správu sa nepodarilo zašifrovať pre toto zariadenie" };
  }
  try {
    const headers = new Headers(init.headers);
    headers.set("Urgency", options.urgency);
    const res = await fetch(s.endpoint, { ...init, headers });
    if (res.status === 404 || res.status === 410)
      return { outcome: "gone", error: `Odber už neplatí (${res.status})` };
    if (res.ok) return { outcome: "sent" };
    console.error(`Push failed [${res.status}] for ${s.endpoint.slice(0, 60)}`);
    return res.status === 429 || res.status >= 500
      ? { outcome: "retry", error: `Push služba dočasne neprijala správu (${res.status})` }
      : { outcome: "rejected", error: `Push služba správu odmietla (${res.status})` };
  } catch (error) {
    console.error("Push error", error);
    return { outcome: "retry", error: "Push služba bola nedostupná" };
  }
}

/** Zašifruje a odošle jednu push správu na jeden odber. */
export async function deliverPush(
  s: PushRow,
  content: PushContent,
  vapid: Vapid,
  options: PushDelivery,
): Promise<PushOutcome> {
  return (await attemptPush(s, content, vapid, options)).outcome;
}

/** Spracuje zoznam najviac po POOL položkách naraz a zachová poradie výsledkov. */
export async function inPool<T, R>(items: T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += POOL) {
    out.push(...(await Promise.all(items.slice(i, i + POOL).map(fn))));
  }
  return out;
}

/**
 * Pošle web-push správu odberom. Prvých PUSH_BATCH odíde hneď v tomto behu
 * (búrka ani vietor nesmú čakať), zvyšok ide do fronty v databáze, ktorú
 * postupne odosiela pravidelná úloha. V pravidelných úlohách je PUSH_BATCH
 * spoločný pre celý beh, nie pre každé odoslanie zvlášť. Vracia odbery odmietnuté push službou
 * (404/410), ktoré má volajúci zmazať.
 */
export async function sendPushToAll(
  subs: PushRow[],
  content: PushContent,
  options: PushOptions = {},
): Promise<{ sent: number; removed: string[]; queued: number; rejected: number }> {
  // upozornenie na počasie má zmysel len krátko a musí prísť hneď
  const resolved: PushDelivery = { urgency: options.urgency ?? "high", ttl: options.ttl ?? 1800 };
  const vapid = loadVapid();
  if (!vapid) return { sent: 0, removed: [], queued: 0, rejected: 0 };

  // Úloha, ktorá v jednom behu upozorní viac okresov, má jeden spoločný rozpočet.
  const { takePushBudget, notePushResult } = await import("./push-budget.server");
  const direct = takePushBudget(subs.length, PUSH_BATCH);
  const now = subs.slice(0, direct);
  const later = subs.slice(direct);

  // Fronta sa zapíše ako prvá: aj keby beh nedobehol, zvyšok sa nestratí.
  let queued = 0;
  if (later.length > 0) {
    const { enqueuePush } = await import("./push-queue.server");
    queued = await enqueuePush(later, content, resolved);
  }

  const attempts = await inPool(now, (s) => attemptPush(s, content, vapid, resolved));
  const removed: string[] = [];
  const again: PushRow[] = [];
  const sentIds: string[] = [];
  const errors: { id: string; error: string }[] = [];
  let rejected = 0;
  attempts.forEach((attempt, i) => {
    const sub = now[i];
    if (!sub) return;
    if (attempt.outcome === "sent") sentIds.push(sub.id);
    else if (attempt.outcome === "gone") removed.push(sub.id);
    else {
      if (attempt.outcome === "retry") again.push(sub);
      else rejected += 1;
      errors.push({ id: sub.id, error: attempt.error ?? "Neznáma chyba" });
    }
  });
  // Dočasné zlyhanie (preťažená push služba, výpadok siete) sa skúsi znova z fronty.
  if (again.length > 0) {
    const { enqueuePush } = await import("./push-queue.server");
    queued += await enqueuePush(again, content, resolved);
  }

  // V behu úlohy sa výsledky zapíšu naraz na konci, inak hneď.
  const entry = {
    area: options.area ?? content.title,
    subs: subs.length,
    sent: sentIds.length,
    rejected,
    removed: removed.length,
    queued,
  };
  if (!notePushResult(entry, sentIds, errors)) {
    const { recordPushOutcomes } = await import("./push-log.server");
    await recordPushOutcomes(sentIds, errors);
  }
  return { sent: sentIds.length, removed, queued, rejected };
}
