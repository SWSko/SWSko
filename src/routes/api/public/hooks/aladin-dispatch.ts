import { createFileRoute } from "@tanstack/react-router";
import { runJob } from "@/lib/job-runs.server";

/**
 * Každých 10 minút: ak ČHMÚ zverejnil nový úplný beh ALADIN, ktorý ešte nie je
 * spracovaný, spustí GitHub workflowy aladin.yml a aladin-upper.yml.
 * Zároveň o 6:00 zverejní aktualitu s novinkami na webe (release-notes).
 */
export const Route = createFileRoute("/api/public/hooks/aladin-dispatch")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        return runJob("aladin-dispatch", request, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { announceReleaseNotes } = await import("@/lib/release-notes.server");
          // novinky idú prvé, aby ich nezastavil výpadok modelov, a samy nezastavia modely
          const news = await announceReleaseNotes(supabaseAdmin).catch((e: unknown) =>
            e instanceof Error ? `chyba: ${e.message}` : "chyba",
          );
          const { dispatchAladin } = await import("@/lib/aladin-dispatch.server");
          const out = await dispatchAladin();
          return news ? { ...out, novinky: news, quiet: false } : out;
        });
      },
    },
  },
});
