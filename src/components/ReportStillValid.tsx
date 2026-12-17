import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { confirmReport } from "@/lib/reports.functions";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { isExtendable, reportExpiresAt } from "@/lib/report-validity";

type Props = {
  report: {
    id: string;
    typ_javu: string;
    created_at: string;
    valid_until?: string | null;
    confirm_count?: number | null;
    confirm_note?: string | null;
  };
};

const hhmm = (ms: number) =>
  new Date(ms).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

/** Pri hmle a poľadovici: čím je hlásenie potvrdené, dokedy platí a tlačidlo „Stále trvá". */
export default function ReportStillValid({ report }: Props) {
  const { isAuthed } = useCurrentUser();
  const confirm = useServerFn(confirmReport);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (!isExtendable(report.typ_javu)) return null;

  const expires = reportExpiresAt(report);
  if (expires < Date.now()) return null;

  const onClick = async () => {
    setBusy(true);
    try {
      const res = await confirm({ data: { id: report.id } });
      setDone(true);
      toast.success(
        res.extended && res.valid_until
          ? `Ďakujeme, hlásenie platí do ${hhmm(new Date(res.valid_until).getTime())}.`
          : "Ďakujeme, hlásenie už nedávno niekto potvrdil.",
      );
      void qc.invalidateQueries({ queryKey: ["reports"] });
    } catch {
      toast.error("Potvrdenie sa nepodarilo, skús to znova.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
      {report.confirm_note ? (
        <span>
          {report.confirm_note}
          {(report.confirm_count ?? 0) > 1 ? ` (potvrdené ${report.confirm_count}×)` : ""}
        </span>
      ) : null}
      <span>platí do {hhmm(expires)}</span>
      {isAuthed && !done ? (
        <button
          type="button"
          onClick={() => void onClick()}
          disabled={busy}
          className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 font-medium text-foreground hover:bg-muted disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
          Stále trvá
        </button>
      ) : null}
    </div>
  );
}
