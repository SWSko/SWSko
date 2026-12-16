import { afterEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { updateDailyExtremes } from "./temp-extremes.server";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("denné minimum nájde aj v súbore, ktorý by výber každého druhého súboru vynechal", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-11T12:00:00Z"));
  const files: Record<string, unknown[]> = {
    "aws1min-10-00.json": [{ ind_kli: 11800, minuta: "2026-12-11T09:00:00", t: 1.0 }],
    "aws1min-10-05.json": [{ ind_kli: 11816, minuta: "2026-12-11T09:04:00", t: -6.5 }],
    "aws1min-10-10.json": [{ ind_kli: 11800, minuta: "2026-12-11T09:09:00", t: 1.2 }],
    "aws1min-10-15.json": [{ ind_kli: 11800, minuta: "2026-12-11T09:14:00", t: 1.4 }],
  };
  vi.stubGlobal("fetch", async (input: unknown) => {
    const url = String(input);
    if (url.endsWith("/"))
      return new Response(
        Object.keys(files)
          .map((f) => `<a href="${f}">x</a>`)
          .join(""),
      );
    return new Response(JSON.stringify({ data: files[url.slice(url.lastIndexOf("/") + 1)] ?? [] }));
  });
  let saved: Record<string, unknown> = {};
  const supabase = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
      upsert: async (row: Record<string, unknown>) => {
        saved = row;
        return { error: null };
      },
    }),
  } as unknown as SupabaseClient;

  const result = await updateDailyExtremes(supabase);
  expect(result.processed).toBe(4);
  expect(saved["min_temp"]).toBe(-6.5);
  expect(saved["max_temp"]).toBe(1.4);
});
