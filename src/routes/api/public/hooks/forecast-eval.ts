import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { cronSecretOk, runJobLogged } from "@/lib/job-runs.server";

/**
 * Vyhodnotenie predpovedí: `snapshot` uloží o 23:00 predpovede modelov na zajtrajšok,
 * `evaluate` po polnoci doplní k včerajšku skutočné hodnoty staníc SHMÚ.
 */
export const Route = createFileRoute("/api/public/hooks/forecast-eval")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Plánovač posiela spoločný kľúč x-cron-secret; spravovaný plán posiela Bearer.
        if (!(await cronSecretOk(request))) {
          const authFailure = await authenticateCronRequest(request);
          if (authFailure) return authFailure;
        }

        let task: unknown;
        try {
          task = ((await request.json()) as { task?: unknown }).task;
        } catch {
          task = null;
        }
        if (task !== "snapshot" && task !== "evaluate") {
          return Response.json({ ok: false, error: "Unknown task" }, { status: 400 });
        }
        const outcome = await runJobLogged(`forecast-${task}`, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { snapshotForecasts, evaluateForecasts } =
            await import("@/lib/forecast-eval.server");
          if (task === "snapshot") return snapshotForecasts(supabaseAdmin);
          const evaluated = await evaluateForecasts(supabaseAdmin);
          // mimo nočných hodín vyhodnotenie nebeží, archív tiež nie
          if ("reason" in evaluated) return evaluated;
          // archív počasia číta práve doplnené merania; jeho chyba nesmie zhodiť vyhodnotenie
          const { updateWeatherDays } = await import("@/lib/weather-days.server");
          const weatherDays = await updateWeatherDays(supabaseAdmin).catch((e: unknown) => ({
            error:
              e instanceof Error ? e.message : ((e as { message?: string })?.message ?? "chyba"),
          }));
          return { ...evaluated, weatherDays };
        });
        if (!outcome.ok) return Response.json({ ok: false, error: outcome.error }, { status: 500 });
        return Response.json({ ok: true, ...outcome.result });
      },
    },
  },
});
