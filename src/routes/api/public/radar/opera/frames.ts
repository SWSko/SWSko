import { createFileRoute } from "@tanstack/react-router";

/** Zoznam posledných celoeurópskych radarových snímkov OPERA. */
export const Route = createFileRoute("/api/public/radar/opera/frames")({
  server: {
    handlers: {
      GET: async () => {
        const { radarFramesResponse } = await import("@/lib/radar-frames.server");
        const { listOperaFrames } = await import("@/lib/opera-radar.server");
        return radarFramesResponse("opera-frames", 60 * 1000, () => listOperaFrames(12));
      },
    },
  },
});
