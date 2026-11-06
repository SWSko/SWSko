import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { fetchShmuReadings } from "./shmu-current.server";

afterEach(() => {
  // Each test restores the network and clock spies explicitly.
});

describe("SHMÚ temperature fetching", () => {
  test("keeps temperatures when a supplementary rain file is malformed and sorts the listing", async () => {
    const clock = spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-06T07:42:00Z"));
    const network = spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/")) return new Response('<a href="aws1min-new.json">new</a><a href="aws1min-old.json">old</a>');
      if (url.endsWith("aws1min-old.json")) return new Response(JSON.stringify({ data: [{ ind_kli: 11800, minuta: "2026-11-06T07:38:00", t: -1.1 }] }));
      return new Response("invalid JSON");
    });
    try {
      const readings = await fetchShmuReadings();
      expect(readings.find((r) => r.id === "shmu-11800")?.temp).toBe(-1.1);
      expect(readings.find((r) => r.id === "shmu-11800")?.obsTime).toBe("2026-11-06T07:38:00+01:00");
    } finally {
      network.mockRestore();
      clock.mockRestore();
    }
  });
  test("skips a malformed newest file instead of abandoning the SHMÚ network", async () => {
    const clock = spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-06T07:42:00Z"));
    const network = spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/")) return new Response('<a href="aws1min-01.json">older</a><a href="aws1min-02.json">newer</a>');
      if (url.endsWith("02.json")) return new Response("invalid JSON");
      return new Response(JSON.stringify({ data: [{ ind_kli: 11800, minuta: "2026-11-06T07:38:00", t: -1.1 }] }));
    });
    try {
      expect((await fetchShmuReadings()).length).toBe(1);
    } finally {
      network.mockRestore();
      clock.mockRestore();
    }
  });
});