import { createFileRoute } from "@tanstack/react-router";
import { cronSecretOk, noteHeartbeat } from "@/lib/job-runs.server";

/**
 * Odošle jednu dávku upozornení z fronty. Plánovač ho pri plnej fronte volá
 * viackrát naraz, preto sa tu beh nezamyká ani nezapisuje do denníka úloh.
 */
export const Route = createFileRoute("/api/public/hooks/push-queue")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await cronSecretOk(request))) {
          return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        }
        await noteHeartbeat("push-queue");
        try {
          const { drainPushQueue } = await import("@/lib/push-queue.server");
          return Response.json({ ok: true, ...(await drainPushQueue()) });
        } catch (error) {
          console.error("push-queue", error);
          return Response.json({ ok: false, error: "Queue failed" }, { status: 500 });
        }
      },
    },
  },
});
