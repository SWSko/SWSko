import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { listReports, deleteReport } from "@/lib/reports.functions";
import { styleForJav } from "@/lib/jav-style";
import { useIsStaff } from "@/hooks/useIsStaff";

/** Zoznam posledných hlásení pre danú krajinu s možnosťou mazania pre adminov. */
export default function CountryReportsList({ country }: { country: "CZ" | "AT" }) {
  const key = country.toLowerCase();
  const { isStaff } = useIsStaff();
  const qc = useQueryClient();
  const removeFn = useServerFn(deleteReport);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data: reports = [] } = useQuery({
    queryKey: ["reports", key],
    queryFn: () => listReports({ data: { country } }),
    refetchInterval: 60_000,
  });

  const handleDelete = async (id: string) => {
    if (!window.confirm("Naozaj zmazať toto hlásenie?")) return;
    setDeletingId(id);
    try {
      await removeFn({ data: { id } });
      await qc.invalidateQueries({ queryKey: ["reports", key] });
      toast.success("Hlásenie bolo zmazané.");
    } catch {
      toast.error("Hlásenie sa nepodarilo zmazať.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mt-6 rounded-xl border border-border bg-card/60 p-5 sm:p-6">
      <h2 className="mb-4 text-lg font-semibold">Posledné hlásenia</h2>
      {reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">Zatiaľ neboli pridané žiadne hlásenia.</p>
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
                    {r.typ_javu}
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
                  <span>— {r.author_name ?? "Anonym"}</span>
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
                      <span className="ml-1">Zmazať</span>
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
