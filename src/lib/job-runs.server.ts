import type { SupabaseClient } from "@supabase/supabase-js";

let cachedKey: { value: string; at: number } | null = null;

/** Načíta tajný kľúč plánovača z databázy (s krátkou pamäťou). */
export async function loadCronKey(): Promise<string | null> {
  if (cachedKey && Date.now() - cachedKey.at < 5 * 60_000) return cachedKey.value;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("cron_keys")
    .select("key")
    .eq("name", "default")
    .maybeSingle();
  const key = (data as { key?: string } | null)?.key ?? null;
  if (key) cachedKey = { value: key, at: Date.now() };
  return key;
}

/**
 * Overí, či požiadavka prišla od nášho plánovača (pg_cron) — porovnáva
 * tajný kľúč v hlavičke `x-cron-secret` v konštantnom čase.
 */
export async function cronSecretOk(request: Request): Promise<boolean> {
  const expected = await loadCronKey();
  if (!expected) return true; // kľúč zatiaľ nenastavený — nespôsobíme výpadok úloh
  const provided = request.headers.get("x-cron-secret") ?? "";
  const a = new TextEncoder().encode(provided);
  const b = new TextEncoder().encode(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

/**
 * Spustí automatickú úlohu a zapíše výsledok do tabuľky job_runs,
 * aby admin videl, kedy naposledy zbehla a či nezlyhala.
 */
export async function runJob(
  job: string,
  request: Request,
  fn: () => Promise<Record<string, unknown>>,
): Promise<Response> {
  if (!(await cronSecretOk(request))) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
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
    // Úspešné „prázdne" behy nelogujeme, aby tabuľka zbytočne nerástla.
    const quiet =
      result["quiet"] === true || result["reason"] === "not-scheduled-hour";
    if (!quiet) await log(supabaseAdmin, true, result, null);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await log(supabaseAdmin, false, null, message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
