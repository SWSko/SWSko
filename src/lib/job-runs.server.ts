import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Spustí automatickú úlohu a zapíše výsledok do tabuľky job_runs,
 * aby admin videl, kedy naposledy zbehla a či nezlyhala.
 */
export async function runJob(
  job: string,
  fn: () => Promise<Record<string, unknown>>,
): Promise<Response> {
  const started = Date.now();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const log = async (
    client: SupabaseClient,
    ok: boolean,
    detail: Record<string, unknown> | null,
    error: string | null,
  ) => {
    try {
      await client.from("job_runs").insert({
        job,
        ok,
        detail,
        error,
        duration_ms: Date.now() - started,
      });
    } catch {
      // logovanie nesmie zhodiť samotnú úlohu
    }
  };

  try {
    const result = await fn();
    await log(supabaseAdmin, true, result, null);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await log(supabaseAdmin, false, null, message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
