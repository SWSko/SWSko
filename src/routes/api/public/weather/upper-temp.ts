import { createFileRoute } from "@tanstack/react-router";
import { UPPER_LEVELS, UPPER_MODELS, type UpperLevel, type UpperModel } from "@/lib/upper-temp";

export const Route = createFileRoute("/api/public/weather/upper-temp")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const sp = new URL(request.url).searchParams;
        const model = sp.get("model") as UpperModel;
        const level = Number(sp.get("level")) as UpperLevel;
        if (!UPPER_MODELS.includes(model) || !UPPER_LEVELS.includes(level)) {
          return Response.json({ error: "Invalid parameters" }, { status: 400 });
        }
        try {
          const { fetchUpperTemp } = await import("@/lib/upper-temp.server");
          const { edgeCached } = await import("@/lib/server-cache");
          let source = "fresh";
          const data = await edgeCached(`upper-temp-${model}-${level}`, 5 * 60_000, () => fetchUpperTemp(model, level), {
            onSource: (s) => {
              source = s;
            },
          });
          return Response.json(data, {
            headers: { "cache-control": "public, max-age=600, stale-while-revalidate=1800", "x-sws-cache": source },
          });
        } catch (error) {
          const { GridPendingError } = await import("@/lib/upper-temp.server");
          const pending = error instanceof GridPendingError;
          return Response.json(
            { error: error instanceof Error ? error.message : "Dáta nie sú dostupné.", pending },
            { status: 503, headers: { "cache-control": "no-store" } },
          );
        }
      },
    },
  },
});
