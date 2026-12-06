import { describe, expect, it } from "vitest";
import { APP_VERSION, CHANGELOG } from "./changelog";

describe("changelog", () => {
  it("verzia je najnovší záznam a záznamy idú od najnovšieho", () => {
    expect(APP_VERSION).toBe(CHANGELOG[0]!.version);
    const versions = CHANGELOG.map((e) => e.version);
    expect([...versions].sort().reverse()).toEqual(versions);
    for (const v of versions) expect(v).toMatch(/^\d{4}\.\d{2}\.\d{2}-\d+$/);
  });
});
