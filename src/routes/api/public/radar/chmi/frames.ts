import { createFileRoute } from "@tanstack/react-router";

/** Zoznam posledných radarových snímkov ČHMÚ (opendata) s krátkou server cache. */
export const Route = createFileRoute("/api/public/radar/chmi/frames")({
  server: {
    handlers: {
      GET: async () => {
        const { radarFramesResponse } = await import("@/lib/radar-frames.server");
        const { listChmiFrames } = await import("@/lib/chmi-radar.server");
        return radarFramesResponse("chmi-frames", 60 * 1000, () => listChmiFrames(8));
      },
    },
  },
});
