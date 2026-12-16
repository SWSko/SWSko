import { describe, it as test } from "vitest";
import { strict as assert } from "node:assert";
import { fetchShmuReadings } from "./shmu-current.server";

describe("SHMÚ temperature fetching", () => {
  test("keeps temperatures when a supplementary rain file is malformed and sorts the listing", async () => {
    const originalNow = Date.now;
    const originalFetch = globalThis.fetch;
    Date.now = () => Date.parse("2026-11-06T07:42:00Z");
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/"))
        return new Response('<a href="aws1min-new.json">new</a><a href="aws1min-old.json">old</a>');
      if (url.endsWith("aws1min-old.json"))
        return new Response(
          JSON.stringify({ data: [{ ind_kli: 11800, minuta: "2026-11-06T07:38:00", t: -1.1 }] }),
        );
      return new Response("invalid JSON");
    };
    try {
      const readings = await fetchShmuReadings();
      assert.equal(readings.find((r) => r.id === "shmu-11800")?.temp, -1.1);
      assert.equal(readings.find((r) => r.id === "shmu-11800")?.obsTime, "2026-11-06T07:38:00Z");
    } finally {
      globalThis.fetch = originalFetch;
      Date.now = originalNow;
    }
  });
  test("skips a malformed newest file instead of abandoning the SHMÚ network", async () => {
    const originalNow = Date.now;
    const originalFetch = globalThis.fetch;
    Date.now = () => Date.parse("2026-11-06T07:42:00Z");
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/"))
        return new Response(
          '<a href="aws1min-01.json">older</a><a href="aws1min-02.json">newer</a>',
        );
      if (url.endsWith("02.json")) return new Response("invalid JSON");
      return new Response(
        JSON.stringify({ data: [{ ind_kli: 11800, minuta: "2026-11-06T07:38:00", t: -1.1 }] }),
      );
    };
    try {
      assert.equal((await fetchShmuReadings()).length, 1);
    } finally {
      globalThis.fetch = originalFetch;
      Date.now = originalNow;
    }
  });
});
