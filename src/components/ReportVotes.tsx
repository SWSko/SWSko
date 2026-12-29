import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useIsStaff } from "@/hooks/useIsStaff";
import { reportExpiresAt } from "@/lib/report-validity";
import { isDoubtful, NO_VOTES, withVote, type VoteCounts } from "@/lib/report-votes";
import { listReportVotes, voteReport } from "@/lib/report-votes.functions";
import { userError } from "@/lib/user-errors";
import { visitorId } from "@/lib/visitor-id";

type Votes = Record<string, VoteCounts> | null;

/** Palec hore / dole pri platnom hlásení. Tím SWS vidí aj štítok „Možno falošné". */
export default function ReportVotes({
  report,
}: {
  report: { id: string; created_at: string; valid_until?: string | null };
}) {
  const { user, loading } = useCurrentUser();
  const { isStaff } = useIsStaff();
  const list = useServerFn(listReportVotes);
  const send = useServerFn(voteReport);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const key = ["report-votes", user?.id ?? null];
  const { data } = useQuery<Votes>({
    queryKey: key,
    queryFn: () => list({ data: { visitor: visitorId() } }),
    enabled: !loading,
    staleTime: 60_000,
    retry: false,
  });
  if (!data || reportExpiresAt(report) < Date.now()) return null;

  const votes = data[report.id] ?? NO_VOTES;
  const store = (v: VoteCounts) =>
    qc.setQueryData<Votes>(key, (old) => ({ ...(old ?? {}), [report.id]: v }));

  const onVote = async (tapped: -1 | 1) => {
    const next = withVote(votes, tapped);
    setBusy(true);
    store(next);
    try {
      store(await send({ data: { id: report.id, visitor: visitorId(), vote: next.mine } }));
    } catch (err) {
      store(votes);
      toast.error(userError(err, "Hlas sa nepodarilo uložiť. Hlásenie už možno neplatí."));
    } finally {
      setBusy(false);
    }
  };

  const button = (value: -1 | 1) => {
    const on = votes.mine === value;
    const Icon = value === 1 ? ThumbsUp : ThumbsDown;
    const count = value === 1 ? votes.likes : votes.dislikes;
    const active =
      value === 1
        ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
        : "border-red-500/60 bg-red-500/15 text-red-600 dark:text-red-400";
    return (
      <button
        type="button"
        onClick={() => void onVote(value)}
        disabled={busy}
        aria-pressed={on}
        aria-label={`${value === 1 ? "Hlásenie sedí" : "Hlásenie nesedí"}, počet hlasov ${count}`}
        title={value === 1 ? "Hlásenie sedí" : "Hlásenie nesedí"}
        className={`inline-flex min-h-8 min-w-11 items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-medium tabular-nums transition ${
          on ? active : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        <Icon className="h-3.5 w-3.5" />
        {count > 0 ? count : null}
      </button>
    );
  };

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-2">
      {button(1)}
      {button(-1)}
      {isStaff && isDoubtful(votes) ? (
        <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-600 dark:text-red-400">
          Možno falošné
        </span>
      ) : null}
    </div>
  );
}
