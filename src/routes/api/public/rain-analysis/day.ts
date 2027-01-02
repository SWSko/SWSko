import { createFileRoute } from "@tanstack/react-router";

const HOUR = 3_600_000;

/** Všetkých 24 hodín v jednom súbore; `t` = koniec obdobia v ms. 204 = ešte nie je pripravený. */
export const Route = createFileRoute("/api/public/rain-analysis/day")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const end = Number(new URL(request.url).searchParams.get("t"));
        const age = Date.now() - end;
        if (!Number.isInteger(end) || end % HOUR || age < 15 * 60_000 || age > 4 * HOUR)
          return new Response("Neplatný čas.", { status: 400 });
        const { rainDay } = await import("@/lib/rain-analysis.server");
        const url = await rainDay(end).catch((e: unknown) => {
          console.error("rain-analysis day", e);
          return null;
        });
        return url
          ? new Response(null, {
              status: 302,
              headers: { location: url, "cache-control": "public, max-age=14400, immutable" },
            })
          : new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
      },
    },
  },
});
