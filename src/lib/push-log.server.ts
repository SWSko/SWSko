import { takePushResults, type PushError, type PushLogEntry } from "./push-budget.server";

/** Zoznam id v jednej požiadavke (dĺžka URL). */
const CHUNK = 150;
/** Záznam úlohy nesmie rásť donekonečna – pri veľkej búrke stačí prvých 80 odoslaní. */
const MAX_LOG = 80;

/**
 * Zapíše k odberom čas posledného úspešného odoslania a poslednú chybu.
 * „Úspešné“ znamená, že správu prijala push služba prehliadača; či ju
 * telefón naozaj zobrazil, sa server nedozvie. Zlyhanie zápisu nesmie
 * zhodiť samotné upozornenie.
 */
export async function recordPushOutcomes(sentIds: string[], errors: PushError[]): Promise<void> {
  if (sentIds.length === 0 && errors.length === 0) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const at = new Date().toISOString();
    const ok = [...new Set(sentIds)];
    for (let i = 0; i < ok.length; i += CHUNK) {
      await supabaseAdmin
        .from("push_subscriptions")
        .update({ last_success_at: at })
        .in("id", ok.slice(i, i + CHUNK));
    }
    const byError = new Map<string, string[]>();
    for (const e of errors) byError.set(e.error, [...(byError.get(e.error) ?? []), e.id]);
    for (const [error, ids] of byError) {
      for (let i = 0; i < ids.length; i += CHUNK) {
        await supabaseAdmin
          .from("push_subscriptions")
          .update({ last_error_at: at, last_error: error })
          .in("id", ids.slice(i, i + CHUNK));
      }
    }
  } catch (error) {
    console.error("recordPushOutcomes", error);
  }
}

/**
 * Na konci behu úlohy zapíše nazbierané výsledky k odberom a vráti zoznam
 * odoslaní (okres, počet odberov, odoslané / odmietnuté / do fronty) pre záznam úlohy.
 */
export async function flushPushResults(): Promise<PushLogEntry[]> {
  const { log, sentIds, errors } = takePushResults();
  await recordPushOutcomes(sentIds, errors);
  return log.slice(0, MAX_LOG);
}
