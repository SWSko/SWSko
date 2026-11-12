import type { QueryClient } from "@tanstack/react-query";

/** Refresh every report view, including country maps and history. */
export function refreshReports(client: QueryClient) {
  return client.invalidateQueries({ queryKey: ["reports"] });
}