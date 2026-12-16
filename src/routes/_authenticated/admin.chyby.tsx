import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bug, CheckCircle2, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { listBugReports, updateBugReport, type BugReport } from "@/lib/bug-reports.functions";

export const Route = createFileRoute("/_authenticated/admin/chyby")({
  component: AdminBugReports,
  head: () => ({ meta: [{ title: "Nahlásené chyby | Administrácia SWS" }] }),
});

function AdminBugReports() {
  const load = useServerFn(listBugReports);
  const update = useServerFn(updateBugReport);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-bug-reports"],
    queryFn: () => load(),
  });

  const act = async (r: BugReport, action: "resolve" | "reopen" | "delete") => {
    if (action === "delete" && !confirm("Naozaj zmazať toto hlásenie chyby?")) return;
    try {
      await update({ data: { id: r.id, action } });
      await refetch();
    } catch {
      toast.error("Nepodarilo sa uložiť.");
    }
  };

  const open = (data ?? []).filter((r) => r.status === "new");
  const resolved = (data ?? []).filter((r) => r.status === "resolved");

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
        <Bug className="h-6 w-6 text-primary" aria-hidden /> Nahlásené chyby
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Chyby, ktoré návštevníci poslali cez formulár „Nahlásiť chybu“.
      </p>

      {isLoading ? (
        <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Načítavam…
        </div>
      ) : (
        <>
          <Section
            title={`Otvorené (${open.length})`}
            items={open}
            onAct={act}
            empty="Žiadne otvorené chyby."
          />
          <Section
            title={`Vyriešené (${resolved.length})`}
            items={resolved}
            onAct={act}
            empty="Zatiaľ nič."
          />
        </>
      )}
    </div>
  );
}

function Section({
  title,
  items,
  onAct,
  empty,
}: {
  title: string;
  items: BugReport[];
  onAct: (r: BugReport, action: "resolve" | "reopen" | "delete") => void;
  empty: string;
}) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((r) => (
            <li key={r.id} className="rounded-xl border border-border bg-card/60 p-4">
              <p className="whitespace-pre-wrap text-sm">{r.message}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {new Date(r.created_at).toLocaleString("sk-SK", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
                {r.page && /^\/(?!\/)/.test(r.page) ? (
                  <>
                    {" • "}
                    <a href={r.page} className="font-mono text-primary hover:underline">
                      {r.page}
                    </a>
                  </>
                ) : null}
                {r.email ? (
                  <>
                    {" • "}
                    <a href={`mailto:${r.email}`} className="text-primary hover:underline">
                      {r.email}
                    </a>
                  </>
                ) : null}
              </p>
              {r.user_agent ? (
                <p
                  className="mt-1 truncate text-[11px] text-muted-foreground/80"
                  title={r.user_agent}
                >
                  {r.user_agent}
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                {r.status === "new" ? (
                  <Button size="sm" variant="outline" onClick={() => onAct(r, "resolve")}>
                    <CheckCircle2 className="mr-1.5 h-4 w-4" /> Vyriešené
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => onAct(r, "reopen")}>
                    <RotateCcw className="mr-1.5 h-4 w-4" /> Znova otvoriť
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => onAct(r, "delete")}>
                  <Trash2 className="mr-1.5 h-4 w-4" /> Zmazať
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
