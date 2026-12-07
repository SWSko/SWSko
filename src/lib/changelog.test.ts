import { describe, expect, it } from "vitest";
import { APP_VERSION, CHANGELOG } from "./changelog";

describe("changelog", () => {
  it("verzia je najnovší záznam a záznamy idú od najnovšieho", () => {
    expect(APP_VERSION).toBe(CHANGELOG[0]!.version);
    const versions = CHANGELOG.map((e) => e.version);
    // dátum a poradové číslo porovnávame číselne (…-10 je novšie ako …-9)
    const key = (v: string) => {
      const [date, n] = v.split("-");
      return date!.replaceAll(".", "") + String(n).padStart(4, "0");
    };
    expect([...versions].sort((a, b) => key(b).localeCompare(key(a)))).toEqual(versions);
    for (const v of versions) expect(v).toMatch(/^\d{4}\.\d{2}\.\d{2}-\d+$/);
  });
});
