import { createFileRoute } from "@tanstack/react-router";

const HOUR = 3_600_000;

/** Radarový úhrn a zrážkomery za jednu celú hodinu; `t` = jej koniec v ms. */
export const Route = createFileRoute("/api/public/rain-analysis/hour")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const end = Number(new URL(request.url).searchParams.get("t"));
        const age = Date.now() - end;
        if (!Number.isInteger(end) || end % HOUR || age < 15 * 60_000 || age > 27 * HOUR)
          return new Response("Neplatný čas.", { status: 400 });
        try {
          const { rainHour } = await import("@/lib/rain-analysis.server");
          const result = await rainHour(end);
          if ("url" in result)
            return new Response(null, {
              status: 302,
              headers: {
                location: result.url,
                "cache-control": "public, max-age=86400, immutable",
              },
            });
          return Response.json(result.hour, {
            headers: {
              "cache-control": result.final
                ? "public, max-age=86400, immutable"
                : "public, max-age=60",
            },
          });
        } catch (e) {
          console.error("rain-analysis", e);
          return new Response("Údaje SHMÚ sú dočasne nedostupné.", { status: 502 });
        }
      },
    },
  },
});
