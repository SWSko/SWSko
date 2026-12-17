import { describe, expect, it } from "vitest";
import { extendedUntil, reportActiveAt, reportExpiresAt } from "./report-validity";

const T0 = Date.parse("2026-12-17T06:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const MIN = 60_000;

describe("platnosť hlásení", () => {
  it("bez predĺženia platí 45 minút", () => {
    const r = { created_at: iso(T0) };
    expect(reportExpiresAt(r)).toBe(T0 + 45 * MIN);
    expect(reportActiveAt(r, T0 + 44 * MIN)).toBe(true);
    expect(reportActiveAt(r, T0 + 46 * MIN)).toBe(false);
  });

  it("predĺženie posúva koniec platnosti", () => {
    const r = { created_at: iso(T0), valid_until: iso(T0 + 90 * MIN) };
    expect(reportActiveAt(r, T0 + 80 * MIN)).toBe(true);
  });

  it("hmla sa predĺži o 45 minút od potvrdenia", () => {
    const r = { typ_javu: "Hmla", created_at: iso(T0) };
    expect(extendedUntil(r, T0 + 30 * MIN)).toBe(T0 + 75 * MIN);
  });

  it("nepredĺži iný jav, neplatné hlásenie ani za strop", () => {
    expect(extendedUntil({ typ_javu: "Búrka", created_at: iso(T0) }, T0 + 30 * MIN)).toBeNull();
    expect(extendedUntil({ typ_javu: "Hmla", created_at: iso(T0) }, T0 + 50 * MIN)).toBeNull();
    const late = { typ_javu: "Poľadovica", created_at: iso(T0), valid_until: iso(T0 + 350 * MIN) };
    expect(extendedUntil(late, T0 + 340 * MIN)).toBe(T0 + 360 * MIN);
    const capped = {
      typ_javu: "Poľadovica",
      created_at: iso(T0),
      valid_until: iso(T0 + 360 * MIN),
    };
    expect(extendedUntil(capped, T0 + 350 * MIN)).toBeNull();
  });
});
