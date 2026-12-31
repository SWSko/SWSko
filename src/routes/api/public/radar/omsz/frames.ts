import { createFileRoute } from "@tanstack/react-router";

/** Posledné dostupné radarové snímky HungaroMet (OMSZ). */
export const Route = createFileRoute("/api/public/radar/omsz/frames")({
  server: {
    handlers: {
      GET: async () => {
        const { radarFramesResponse } = await import("@/lib/radar-frames.server");
        const { listOmszFrames } = await import("@/lib/omsz-radar.server");
        return radarFramesResponse("omsz-frames", 4 * 60 * 1000, () => listOmszFrames(6));
      },
    },
  },
});
