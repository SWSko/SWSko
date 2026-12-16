import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@block65/webcrypto-web-push", () => ({
  buildPushPayload: vi.fn(async (msg: { options: { ttl: number } }) => ({
    method: "POST",
    headers: { TTL: String(msg.options.ttl), "Content-Encoding": "aes128gcm" },
    body: "x",
  })),
}));

const queueDb = vi.hoisted(() => ({
  inserted: [] as { subscription_id: string }[],
  claimed: [] as Record<string, unknown>[],
  deletes: [] as { table: string; ids: unknown[] }[],
  updates: [] as { values: Record<string, unknown>; ids: unknown[] }[],
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => ({
      insert: async (rows: { subscription_id: string }[]) => {
        queueDb.inserted.push(...rows);
        return { error: null };
      },
      delete: () => ({
        in: async (_column: string, ids: unknown[]) => {
          queueDb.deletes.push({ table, ids });
          return { error: null };
        },
      }),
      update: (values: Record<string, unknown>) => ({
        in: async (_column: string, ids: unknown[]) => {
          queueDb.updates.push({ values, ids });
          return { error: null };
        },
      }),
    }),
    rpc: async () => ({ data: queueDb.claimed, error: null }),
  },
}));

import { PUSH_BATCH, sendPushToAll } from "./notifications.server";
import { drainPushQueue } from "./push-queue.server";
import { withPushBudget } from "./push-budget.server";
import { flushPushResults } from "./push-log.server";

const sub = (id: string) => ({
  id,
  endpoint: `https://push.example/${id}`,
  p256dh: "k",
  auth: "a",
});

describe("doručenie push správ", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    queueDb.inserted.length = 0;
    queueDb.claimed.length = 0;
    queueDb.deletes.length = 0;
    queueDb.updates.length = 0;
  });

  it("počasie ide s vysokou prioritou a krátkou platnosťou, redakčný obsah normálne", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    const calls: Headers[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        calls.push(new Headers(init.headers));
        return new Response(null, { status: 201 });
      }),
    );
    await sendPushToAll([sub("a")], { title: "Búrka", body: "", url: "/blesky" });
    await sendPushToAll(
      [sub("b")],
      { title: "Článok", body: "", url: "/" },
      { urgency: "normal", ttl: 86400 },
    );
    expect(calls[0]!.get("Urgency")).toBe("high");
    expect(calls[0]!.get("TTL")).toBe("1800");
    expect(calls[1]!.get("Urgency")).toBe("normal");
    expect(calls[1]!.get("TTL")).toBe("86400");
  });

  it("neplatný odber (410) označí na zmazanie", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (url: string) => new Response(null, { status: url.endsWith("dead") ? 410 : 201 }),
      ),
    );
    const r = await sendPushToAll([sub("ok"), sub("dead")], { title: "t", body: "", url: "/" });
    expect(r).toEqual({ sent: 1, removed: ["dead"], queued: 0, rejected: 0 });
  });

  it("prvých 40 odberov dostane push hneď, zvyšok ide do fronty", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    const fetched: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        fetched.push(url);
        return new Response(null, { status: 201 });
      }),
    );
    expect(PUSH_BATCH).toBe(40);
    const subs = Array.from({ length: 45 }, (_, i) => sub(`s${i}`));
    const r = await sendPushToAll(subs, { title: "Búrka", body: "", url: "/blesky" });
    expect(r).toEqual({ sent: 40, removed: [], queued: 5, rejected: 0 });
    expect(fetched).toHaveLength(40);
    expect(queueDb.inserted.map((row) => row.subscription_id)).toEqual([
      "s40",
      "s41",
      "s42",
      "s43",
      "s44",
    ]);
    expect(queueDb.inserted[0]).toMatchObject({ urgency: "high", ttl: 1800 });
  });

  it("viac okresov v jednom behu si delí spolu 40 okamžitých správ", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    const fetched: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        fetched.push(url);
        return new Response(null, { status: 201 });
      }),
    );
    const okres = (name: string) => Array.from({ length: 30 }, (_, i) => sub(`${name}${i}`));
    const results = await withPushBudget(PUSH_BATCH, async () => [
      await sendPushToAll(okres("a"), { title: "Búrka", body: "", url: "/blesky" }),
      await sendPushToAll(okres("b"), { title: "Búrka", body: "", url: "/blesky" }),
      await sendPushToAll(okres("c"), { title: "Búrka", body: "", url: "/blesky" }),
    ]);
    expect(results.map((r) => [r.sent, r.queued])).toEqual([
      [30, 0],
      [10, 20],
      [0, 30],
    ]);
    expect(fetched).toHaveLength(40);
    expect(queueDb.inserted).toHaveLength(50);
  });

  it("dočasne zlyhaný push z prvej dávky ide do fronty na ďalší pokus", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (url: string) =>
          new Response(null, {
            status: url.endsWith("busy") ? 429 : url.endsWith("bad") ? 400 : 201,
          }),
      ),
    );
    const r = await sendPushToAll([sub("ok"), sub("busy"), sub("bad")], {
      title: "t",
      body: "",
      url: "/",
    });
    expect(r).toEqual({ sent: 1, removed: [], queued: 1, rejected: 1 });
    expect(queueDb.inserted.map((row) => row.subscription_id)).toEqual(["busy"]);
  });

  it("z fronty: doručené zmaže, neplatný odber (410) zmaže aj z odberov, dočasnú chybu nechá na ďalší pokus", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    const headers: Headers[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        headers.push(new Headers(init.headers));
        return new Response(null, {
          status: url.endsWith("dead") ? 410 : url.endsWith("busy") ? 503 : 201,
        });
      }),
    );
    const content = { title: "Článok", body: "", url: "/" };
    queueDb.claimed.push(
      ...["ok", "dead", "busy"].map((id, i) => ({
        ...sub(id),
        id: i + 1,
        subscription_id: id,
        content,
        urgency: "normal",
        ttl: 86400,
      })),
    );
    const r = await drainPushQueue();
    expect(r).toEqual({ claimed: 3, sent: 1, removed: 1, retry: 1 });
    expect(headers[0]!.get("Urgency")).toBe("normal");
    expect(headers[0]!.get("TTL")).toBe("86400");
    expect(queueDb.deletes).toEqual([
      { table: "push_queue", ids: [1, 2] },
      { table: "push_subscriptions", ids: ["dead"] },
    ]);
  });

  it("k odberu zapíše posledné úspešné odoslanie a poslednú chybu", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => new Response(null, { status: url.endsWith("bad") ? 400 : 201 })),
    );
    await sendPushToAll([sub("ok"), sub("bad")], { title: "t", body: "", url: "/" });
    const success = queueDb.updates.find((u) => "last_success_at" in u.values);
    const failure = queueDb.updates.find((u) => "last_error_at" in u.values);
    expect(success?.ids).toEqual(["ok"]);
    expect(failure?.ids).toEqual(["bad"]);
    expect(failure?.values["last_error"]).toContain("400");
  });

  it("úloha dostane pre každý push okres, počet odberov a výsledok", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => new Response(null, { status: url.endsWith("bad") ? 400 : 201 })),
    );
    const push = await withPushBudget(2, async () => {
      await sendPushToAll(
        [sub("a"), sub("bad"), sub("c")],
        { title: "t", body: "", url: "/" },
        { area: "Piešťany" },
      );
      return flushPushResults();
    });
    expect(push).toEqual([
      { area: "Piešťany", subs: 3, sent: 1, rejected: 1, removed: 0, queued: 1 },
    ]);
  });
});
