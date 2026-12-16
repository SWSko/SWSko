import type { CountryCode } from "@/lib/countries";
import SingleReportImageButton from "@/components/SingleReportImageButton";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { listReports, deleteReport } from "@/lib/reports.functions";
import { styleForJav } from "@/lib/jav-style";
import { useIsStaff } from "@/hooks/useIsStaff";
import { useT } from "@/i18n";
import { javLabel } from "@/lib/jav-i18n";
import ReportsLoadNotice from "@/components/ReportsLoadNotice";

/** Zoznam posledných hlásení pre danú krajinu s možnosťou mazania pre adminov. */
export default function CountryReportsList({ country }: { country: Exclude<CountryCode, "SK"> }) {
  const t = useT();
  const key = country.toLowerCase();
  const { isStaff } = useIsStaff();
  const qc = useQueryClient();
  const removeFn = useServerFn(deleteReport);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const {
    data: reports = [],
    isPending,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["reports", key],
    queryFn: () => listReports({ data: { country } }),
    refetchInterval: 60_000,
  });

  const handleDelete = async (id: string) => {
    if (!window.confirm(t("report.list.confirmDelete"))) return;
    setDeletingId(id);
    try {
      await removeFn({ data: { id } });
      await qc.invalidateQueries({ queryKey: ["reports", key] });
      toast.success(t("report.list.deleted"));
    } catch {
      toast.error(t("report.list.deleteFailed"));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mt-6 rounded-xl border border-border bg-card/60 p-5 sm:p-6">
      <h2 className="mb-4 text-lg font-semibold">{t("report.list.title")}</h2>
      {isPending || isError ? (
        <ReportsLoadNotice error={isError} retry={refetch} fetching={isFetching} />
      ) : reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("report.list.empty")}</p>
      ) : (
        <ul className="max-h-[600px] space-y-3 overflow-y-auto pr-1">
          {reports.slice(0, 30).map((r) => {
            const s = styleForJav(r.typ_javu);
            return (
              <li
                key={r.id}
                className="rounded-lg border border-border/60 bg-background/50 p-3 text-sm"
                style={{ borderLeft: `4px solid ${s.color}` }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong
                    className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold"
                    style={{ background: `${s.color}22`, color: s.color }}
                  >
                    <span>{s.emoji}</span>
                    {javLabel(r.typ_javu, t)}
                  </strong>
                  <time className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString("sk-SK", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </time>
                </div>
                <div className="mt-1 text-foreground/90">
                  {r.lokalita}
                  {r.okres ? ` · ${r.okres}` : ""}
                </div>
                {r.text_hlasenia && <p className="mt-1 text-muted-foreground">{r.text_hlasenia}</p>}
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>— {r.author_name ?? t("map.reports.anonymous")}</span>
                  <SingleReportImageButton report={r} country={country} className="ml-auto" />
                  {isStaff && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={deletingId === r.id}
                      onClick={() => void handleDelete(r.id)}
                    >
                      {deletingId === r.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span className="ml-1">{t("report.list.deleteBtn")}</span>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
