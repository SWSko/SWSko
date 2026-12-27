import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { reportExpiresAt } from "./report-validity";
import { isDoubtful, NO_VOTES, type VoteCounts, type VoteValue } from "./report-votes";

type AdminClient = SupabaseClient<Database>;
/** Tabuľka hlasov nie je vo vygenerovaných typoch databázy. */
const loose = (admin: AdminClient) => admin as unknown as SupabaseClient;

/** Hlasy k platným hláseniam; null, kým databáza hlasovanie nepozná (tlačidlá sa neukážu). */
export async function loadVotes(
  admin: AdminClient,
  voter: string,
): Promise<Record<string, VoteCounts> | null> {
  const { data, error } = await loose(admin).rpc("report_vote_counts", { _voter: voter });
  if (error) {
    console.error("report votes", error.message);
    return null;
  }
  const rows = (data ?? []) as Array<{ report_id: string } & VoteCounts>;
  return Object.fromEntries(
    rows.map((r) => [r.report_id, { likes: r.likes, dislikes: r.dislikes, mine: r.mine }]),
  );
}

/** Uloží, zmení alebo (0) zruší hlas a pri mnohých palcoch dole upozorní adminov. */
export async function saveVote(
  admin: AdminClient,
  reportId: string,
  voter: string,
  vote: VoteValue,
): Promise<VoteCounts> {
  const { data: report, error } = await admin
    .from("reports")
    .select("id, typ_javu, lokalita, okres, country, created_at, valid_until")
    .eq("id", reportId)
    .maybeSingle();
  if (error) throw error;
  if (!report || reportExpiresAt(report) < Date.now()) throw new Error("Hlásenie už neplatí.");

  const table = loose(admin).from("report_votes");
  const { error: voteError } =
    vote === 0
      ? await table.delete().eq("report_id", reportId).eq("voter", voter)
      : await table.upsert({ report_id: reportId, voter, vote }, { onConflict: "report_id,voter" });
  if (voteError) throw voteError;

  const counts = (await loadVotes(admin, voter))?.[reportId] ?? NO_VOTES;
  if (vote === -1 && isDoubtful(counts)) {
    try {
      await alertStaff(admin, report, counts);
    } catch (alertError) {
      console.error("doubtful report alert failed", alertError);
    }
  }
  return counts;
}

/**
 * Push adminom a moderátorom (tí môžu hlásenie zmazať), za jedno hlásenie najviac raz.
 * Do zvončeka sa nezapisuje, ten vidí každý návštevník.
 */
async function alertStaff(
  admin: AdminClient,
  report: { id: string; typ_javu: string; lokalita: string; okres: string | null; country: string },
  counts: VoteCounts,
): Promise<void> {
  const { claimPushSlot } = await import("./push-targeting.server");
  if (!(await claimPushSlot(admin, `report-doubt:${report.id}`, 24 * 60))) return;
  const { data: roles, error } = await admin
    .from("user_roles")
    .select("user_id")
    .in("role", ["admin", "moderator"]);
  if (error) throw error;
  const ids = [...new Set((roles ?? []).map((r) => r.user_id))];
  if (!ids.length) return;
  const { data: subs, error: subsError } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("user_id", ids);
  if (subsError) throw subsError;
  if (!subs?.length) return;

  const { sendPushToAll } = await import("./notifications.server");
  const place = report.okres ? `${report.lokalita}, okres ${report.okres}` : report.lokalita;
  const { removed } = await sendPushToAll(
    subs,
    {
      title: `Možno falošné hlásenie: ${report.typ_javu}`,
      body: `${place}. Palce dole: ${counts.dislikes}, palce hore: ${counts.likes}. Prever ho.`,
      url: report.country === "SK" ? "/hlasenia" : `/${report.country.toLowerCase()}/hlasenia`,
    },
    { urgency: "high", ttl: 45 * 60 },
  );
  if (removed.length) await admin.from("push_subscriptions").delete().in("id", removed);
}
