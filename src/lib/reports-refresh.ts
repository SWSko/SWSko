import type { QueryClient } from "@tanstack/react-query";

/** Refresh every report view, including country maps and history. */
export async function refreshReports(client: QueryClient) {
  await Promise.all([
    client.invalidateQueries({ queryKey: ["reports"] }),
    client.invalidateQueries({ queryKey: ["snow-reports"] }),
  ]);
}
