import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("@/lib/job-runs.server", () => ({
  runJobLogged: async (_job: string, fn: () => Promise<Record<string, unknown>>) => {
    try {
      return { ok: true, result: await fn() };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
}));

import { stationClimateTick } from "@/lib/station-climate.server";

const HOUR = 3_600_000;
function fakeDb() {
  const settings = new Map<string, unknown>();
  const rows: unknown[] = [];
  const db = {
    from: (table: string) => ({
      select: () => ({
        eq: (_: string, key: string) => ({
          maybeSingle: async () => ({
            data: settings.has(key) ? { value: structuredClone(settings.get(key)) } : null,
            error: null,
          }),
        }),
      }),
      upsert: async (v: unknown) => {
        if (table === "site_settings") {
          const s = v as { key: string; value: unknown };
          settings.set(s.key, structuredClone(s.value));
        } else rows.push(...(v as unknown[]));
        return { error: null };
      },
    }),
  };
  return { settings, rows, db: db as unknown as SupabaseClient };
}
const MONTHS = ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09"];
const listing = MONTHS.map((m) => `<a href="${m}/">${m}/</a> 2026-12-01 08:30 -`).join("\n");
const serve = (fail = false) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/daily/")) return new Response(listing);
      if (fail) return new Response("", { status: 503 });
      const month = /daily\/([\d-]+)\//.exec(url)![1]!;
      return Response.json({ data: [{ ind_kli: 11934, datum: `${month}-01`, t_max: 20 }] });
    }),
  );
afterEach(() => vi.unstubAllGlobals());

describe("stationClimateTick", () => {
  it("doplní mesiace na viac behov, potom čaká do ďalšieho dňa", async () => {
    serve();
    const { db, rows, settings } = fakeDb();
    await stationClimateTick(db, 1000);
    expect(Object.keys(settings.get("station_climate_import") as object).sort()).toEqual(
      MONTHS.slice(2),
    );
    await stationClimateTick(db, 2000);
    expect(rows).toHaveLength(5);
    const calls = vi.mocked(fetch).mock.calls.length;
    await stationClimateTick(db, 3000);
    expect(vi.mocked(fetch).mock.calls.length).toBe(calls);
    // ďalší deň len prečíta zoznam
    await stationClimateTick(db, 2000 + 23 * HOUR);
    expect(vi.mocked(fetch).mock.calls.length).toBe(calls + 1);
  });

  it("po chybe skúsi znova až o hodinu", async () => {
    serve(true);
    const { db, settings } = fakeDb();
    await stationClimateTick(db, 1000);
    expect(settings.get("station_climate_check")).toEqual({ next: 1000 + HOUR });
  });
});
