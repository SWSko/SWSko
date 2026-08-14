import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { cached } from "@/lib/server-cache";
import type { WindowExtremes, WindowStation } from "@/lib/temp-window.server";

export type { WindowExtremes, WindowStation };

/** Extrémy za nočné (18:00 → 09:00) alebo denné (06:00 → 21:00) okno. */
export const getTempWindowExtremes = createServerFn({ method: "GET" })
  .inputValidator((input: { mode: "night" | "day" }) => ({
    mode: input?.mode === "day" ? ("day" as const) : ("night" as const),
  }))
  .handler(async ({ data }): Promise<WindowExtremes> => {
    setResponseHeader("Cache-Control", "private, max-age=60");
    const { computeTempWindowExtremes } = await import("@/lib/temp-window.server");
    return cached(
      `temp-window:${data.mode}:${Math.floor(Date.now() / 300_000)}`,
      5 * 60_000,
      () => computeTempWindowExtremes(data.mode),
    );
  });
