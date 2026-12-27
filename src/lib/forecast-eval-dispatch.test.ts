import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const missing = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("@/lib/forecast-eval.server", () => ({ missingOpenMeteo: missing }));

const due = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai-article.server", () => ({ aiArticleDue: due }));

import { dispatchAiArticle, dispatchForecastEval } from "./aladin-dispatch.server";

const MORNING = new Date("2026-12-17T09:00:00Z");
const EVENING = new Date("2026-12-17T22:05:00Z");
let lastRun = "";
const sent: unknown[] = [];

beforeEach(() => {
  sent.length = 0;
  lastRun = "2026-12-16T22:41:03Z";
  missing.mockReset();
  vi.useFakeTimers({ now: MORNING });
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
    if (init?.method === "POST") {
      sent.push(JSON.parse(String(init.body)));
      return new Response(null, { status: 204 });
    }
    return Response.json({ workflow_runs: [{ status: "completed", created_at: lastRun }] });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("spúšťanie vyhodnotenia predpovedí", () => {
  it("ráno doplní včerajšok, keď niektorý model chýba", async () => {
    missing.mockResolvedValue(["gfs_seamless"]);
    expect(await dispatchForecastEval("t", MORNING)).toBe("spustený (2026-12-16)");
    expect(missing).toHaveBeenCalledWith({}, "2026-12-16");
    expect(sent).toEqual([{ ref: "main", inputs: {} }]);
  });

  it("doplnenie neskúša častejšie ako raz za 3 hodiny", async () => {
    missing.mockResolvedValue(["gfs_seamless"]);
    lastRun = "2026-12-17T07:00:00Z";
    expect(await dispatchForecastEval("t", MORNING)).toBe("čaká (2026-12-16)");
    expect(sent).toEqual([]);
  });

  it("úplný včerajšok nechá na pokoji", async () => {
    missing.mockResolvedValue([]);
    expect(await dispatchForecastEval("t", MORNING)).toBeNull();
    expect(sent).toEqual([]);
  });

  it("v 23. hodine ukladá zajtrajšok", async () => {
    vi.setSystemTime(EVENING);
    missing.mockResolvedValue(["gfs_seamless"]);
    expect(await dispatchForecastEval("t", EVENING)).toBe("spustený (2026-12-18)");
    expect(sent).toEqual([{ ref: "main", inputs: { target: "2026-12-18" } }]);
  });
});

describe("spúšťanie AI článku", () => {
  it("dopoludnia, keď uplynuli tri dni", async () => {
    due.mockResolvedValue(true);
    expect(await dispatchAiArticle("t", MORNING)).toBe("spustený");
    expect(sent).toEqual([{ ref: "main" }]);
  });

  it("nespustí ho skôr, mimo dopoludnia ani hneď po neúspešnom behu", async () => {
    due.mockResolvedValue(false);
    expect(await dispatchAiArticle("t", MORNING)).toBeNull();
    due.mockResolvedValue(true);
    expect(await dispatchAiArticle("t", EVENING)).toBeNull();
    lastRun = "2026-12-17T07:30:00Z";
    expect(await dispatchAiArticle("t", MORNING)).toBe("čaká");
    expect(sent).toEqual([]);
  });
});
