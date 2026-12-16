import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ key: null as string | null, fail: false }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            if (state.fail) throw new Error("Unavailable");
            return { data: state.key ? { key: state.key } : null };
          },
        }),
      }),
    }),
  },
}));

beforeEach(() => {
  vi.resetModules();
  state.key = null;
  state.fail = false;
});
describe("scheduler authentication", () => {
  it("rejects requests when the shared key is absent", async () => {
    const { runJob } = await import("./job-runs.server");
    const task = vi.fn(async () => ({ ok: true }));
    const response = await runJob("test", new Request("https://example.com"), task);
    expect(response.status).toBe(401);
    expect(task).not.toHaveBeenCalled();
  });
  it("rejects requests when loading the key fails", async () => {
    state.fail = true;
    const { cronSecretOk } = await import("./job-runs.server");
    expect(await cronSecretOk(new Request("https://example.com"))).toBe(false);
  });
  it("rejects missing and incorrect secrets and accepts only the matching secret", async () => {
    state.key = "test-scheduler-secret";
    const { cronSecretOk } = await import("./job-runs.server");
    expect(await cronSecretOk(new Request("https://example.com"))).toBe(false);
    expect(
      await cronSecretOk(
        new Request("https://example.com", {
          headers: { "x-cron-secret": "test-scheduler-secreX" },
        }),
      ),
    ).toBe(false);
    expect(
      await cronSecretOk(
        new Request("https://example.com", {
          headers: { "x-cron-secret": "test-scheduler-secret" },
        }),
      ),
    ).toBe(true);
  });
});
