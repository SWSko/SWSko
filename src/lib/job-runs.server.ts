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
  let expected: string | null;
  try {
    expected = await loadCronKey();
  } catch {
    return false;
  }
  if (!expected) return false; // Bez kľúča je plánovač vždy uzavretý.
  const provided = request.headers.get("x-cron-secret") ?? "";
  const a = new TextEncoder().encode(provided);
  const b = new TextEncoder().encode(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

/** Kľúč v site_settings s časom posledného spustenia úlohy (aj „tichého“ behu bez záznamu). */
export const HEARTBEAT_PREFIX = "job-heartbeat:";

/**
 * Zapíše, že úloha práve bežala. Tiché behy sa do job_runs nezapisujú,
 * preto prehľad automatiky inak nevie rozlíšiť „nemala čo robiť“ od „vôbec nebeží“.
 */
export async function noteHeartbeat(job: string): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const at = new Date().toISOString();
    await supabaseAdmin
      .from("site_settings")
      .upsert({ key: `${HEARTBEAT_PREFIX}${job}`, value: { at }, updated_at: at });
  } catch {
    // záznam o behu nesmie zhodiť samotnú úlohu
  }
}

/**
 * Spustí úlohu a zapíše výsledok do tabuľky job_runs (bez overovania kľúča).
 * Používa sa aj pri ručnom spustení z administrácie, aby beh prebehol
 * priamo — bez ďalšieho HTTP skoku, ktorý úlohu predčasne ukončoval.
 */
export async function runJobLogged(
  job: string,
  fn: () => Promise<Record<string, unknown>>,
): Promise<{ ok: true; result: Record<string, unknown> } | { ok: false; error: string }> {
  const started = Date.now();

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await noteHeartbeat(job);
  // Opakované kliknutia a plánovač sa nesmú prekryť. Viac súbežných renderov
  // radaru vyčerpávalo časový limit a zanechávalo nedokončené záznamy.
  const runningSince = new Date(started - 8 * 60_000).toISOString();
  const { data: running } = await supabaseAdmin
    .from("job_runs")
    .select("id")
    .eq("job", job)
    .eq("detail->>status", "running")
    .gte("created_at", runningSince)
    .limit(1)
    .maybeSingle();
  if (running?.id) {
    return {
      ok: true,
      result: {
        posted: false,
        quiet: true,
        reason: "Úloha už prebieha — ďalšie súbežné spustenie bolo preskočené.",
      },
    };
  }
  const { data: startedRun } = await supabaseAdmin
    .from("job_runs")
    .insert({
      job,
      ok: false,
      detail: { status: "running" },
      error: "Úloha sa spustila, ale zatiaľ sa nedokončila.",
      duration_ms: 0,
    })
    .select("id")
    .single();
  const log = async (
    client: SupabaseClient,
    ok: boolean,
    detail: Record<string, unknown> | null,
    error: string | null,
  ) => {
    try {
      const values = {
        job,
        ok,
        detail,
        error,
        duration_ms: Date.now() - started,
      };
      if (startedRun?.id) {
        await client.from("job_runs").update(values).eq("id", startedRun.id);
      } else {
        await client.from("job_runs").insert(values);
      }
    } catch {
      // logovanie nesmie zhodiť samotnú úlohu
    }
  };

  try {
    // Všetky upozornenia z jedného behu si delia jeden rozpočet okamžitých push správ.
    const { withPushBudget } = await import("./push-budget.server");
    const { PUSH_BATCH } = await import("./notifications.server");
    const result = await withPushBudget(PUSH_BATCH, async () => {
      const out = await fn();
      // Každé odoslané upozornenie: okres, počet odberov, odoslané / odmietnuté / do fronty.
      const { flushPushResults } = await import("./push-log.server");
      const push = await flushPushResults();
      return push.length > 0 ? { ...out, push } : out;
    });
    // Úspešné „prázdne" behy nelogujeme, aby tabuľka zbytočne nerástla.
    const quiet =
      !result["push"] && (result["quiet"] === true || result["reason"] === "not-scheduled-hour");
    if (!quiet) await log(supabaseAdmin, true, result, null);
    else if (startedRun?.id) await supabaseAdmin.from("job_runs").delete().eq("id", startedRun.id);
    return { ok: true, result };
  } catch (error) {
    const message = errorMessage(error);
    await log(supabaseAdmin, false, null, message);
    return { ok: false, error: message };
  }
}

/**
 * Spustí automatickú úlohu z plánovača — overí tajný kľúč a zapíše výsledok
 * do denníka úloh.
 */
export async function runJob(
  job: string,
  request: Request,
  fn: () => Promise<Record<string, unknown>>,
): Promise<Response> {
  if (!(await cronSecretOk(request))) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const outcome = await runJobLogged(job, fn);
  if (!outcome.ok) return Response.json({ ok: false, error: outcome.error }, { status: 500 });
  return Response.json({ ok: true, ...outcome.result });
}

/** Čitateľná správa aj pre objekty typu PostgrestError (inak by bolo „[object Object]"). */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const e = error as Record<string, unknown>;
    const parts = [e.message, e.details, e.hint, e.code].filter((v) => typeof v === "string" && v);
    if (parts.length) return parts.join(" | ");
    try {
      return JSON.stringify(error);
    } catch {
      /* ignore */
    }
  }
  return String(error);
}
