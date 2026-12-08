import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@block65/webcrypto-web-push", () => ({
  buildPushPayload: vi.fn(async (msg: { options: { ttl: number } }) => ({
    method: "POST",
    headers: { TTL: String(msg.options.ttl), "Content-Encoding": "aes128gcm" },
    body: "x",
  })),
}));

import { sendPushToAll } from "./notifications.server";

const sub = (id: string) => ({ id, endpoint: `https://push.example/${id}`, p256dh: "k", auth: "a" });

describe("doručenie push správ", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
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
    await sendPushToAll([sub("b")], { title: "Článok", body: "", url: "/" }, { urgency: "normal", ttl: 86400 });
    expect(calls[0]!.get("Urgency")).toBe("high");
    expect(calls[0]!.get("TTL")).toBe("1800");
    expect(calls[1]!.get("Urgency")).toBe("normal");
    expect(calls[1]!.get("TTL")).toBe("86400");
  });

  it("neplatný odber (410) označí na zmazanie", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(null, { status: url.endsWith("dead") ? 410 : 201 })));
    const r = await sendPushToAll([sub("ok"), sub("dead")], { title: "t", body: "", url: "/" });
    expect(r).toEqual({ sent: 1, removed: ["dead"] });
  });
});
