import { describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { runRainAlerts } from "./rain-alerts.server";
import { RAIN_ALERTS_AVAILABLE } from "./rain-alerts-config";

describe("pozastavené slovenské dažďové upozornenia", () => {
  it("nečíta radar ani stanice a neposiela ani nezaraďuje push", async () => {
    const fetcher = vi.fn(() => {
      throw new Error("Unexpected outbound request");
    });
    const client = createClient("https://test.invalid", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: fetcher },
    });
    vi.stubGlobal("fetch", fetcher);
    try {
      expect(RAIN_ALERTS_AVAILABLE).toBe(false);
      expect(await runRainAlerts(client, "https://swsko.sk")).toEqual({ disabled: true, sent: 0 });
      expect(fetcher).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
