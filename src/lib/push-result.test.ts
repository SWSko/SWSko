import { describe, expect, it } from "vitest";
import { describePushResult } from "@/lib/push-result";

describe("describePushResult", () => {
  it("ukáže odoslané, frontu aj neúspešné", () => {
    expect(describePushResult({ devices: 49, sent: 38, queued: 9 })).toEqual({
      ok: true,
      text: "Upozornenie odoslané na 38 zariadení, 9 zariadení vo fronte (odíde do pár minút), neúspešné: 2.",
    });
    expect(describePushResult({ devices: 1, sent: 1, queued: 0 }).text).toBe(
      "Upozornenie odoslané na 1 zariadenie.",
    );
  });

  it("nulový výsledok nie je úspech", () => {
    expect(describePushResult({ devices: 0, sent: 0, queued: 0 }).ok).toBe(false);
    expect(describePushResult({ devices: 5, sent: 0, queued: 0 }).ok).toBe(false);
  });
});
