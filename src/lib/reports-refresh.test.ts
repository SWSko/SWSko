import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { refreshReports } from "./reports-refresh";

describe("reports cache refresh", () => {
  it("invalidates snow reports after deletion so maps and summaries remove the deleted measurement", async () => {
    const client = new QueryClient();
    client.setQueryData(["snow-reports"], [{ id: "snow-1" }]);
    client.setQueryData(["reports", "history"], []);
    await refreshReports(client);
    expect(client.getQueryState(["snow-reports"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["reports", "history"])?.isInvalidated).toBe(true);
  });
  it("refreshes Hungary and Poland together with the other countries after submission", async () => {
    const client = new QueryClient();
    const keys = [
      ["reports", "hu"],
      ["reports", "pl"],
      ["reports", "cz"],
      ["reports", "at"],
      ["reports", "list"],
      ["reports", "history"],
    ];
    for (const key of keys) client.setQueryData(key, []);
    client.setQueryData(["stations"], []);
    await refreshReports(client);
    for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    expect(client.getQueryState(["stations"])?.isInvalidated).toBe(false);
  });
});
