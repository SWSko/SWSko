import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  listAllWarnings,
  deleteWarning,
  type Warning,
} from "@/lib/warnings.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlusIcon, PencilIcon, TrashIcon, Loader2Icon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/vystrahy")({
  component: AdminWarningsPage,
  head: () => ({
    meta: [
      { title: "Správa výstrah | Severe Weather Slovakia" },
      { name: "description", content: "Administrácia výstrah počasia." },
    ],
  }),
});

const LEVEL_LABEL: Record<string, string> = {
  yellow: "Žltá",
  orange: "Oranžová",
  red: "Červená",
};
const LEVEL_DOT: Record<string, string> = {
  yellow: "bg-yellow-500",
  orange: "bg-orange-500",
  red: "bg-red-500",
};

function AdminWarningsPage() {
  const fetchAll = useServerFn(listAllWarnings);
  const remove = useServerFn(deleteWarning);

  const { data: rows, isLoading, refetch } = useQuery({
    queryKey: ["admin-warnings"],
    queryFn: () => fetchAll(),
  });

  async function handleDelete(id: string) {
    if (!confirm("Naozaj chceš zmazať túto výstrahu?")) return;
    await remove({ data: { id } });
    await refetch();
  }

  const now = Date.now();

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-3xl font-bold text-foreground">Správa výstrah</h1>
          <Button asChild>
            <Link to="/admin/vystrahy/$id" params={{ id: "nova" }}>
              <PlusIcon className="mr-2 h-4 w-4" />
              Nová výstraha
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <Loader2Icon className="h-8 w-8 animate-spin text-accent" />
        ) : (
          <div className="space-y-4">
            {(rows as Warning[] | undefined)?.map((w) => {
              const active =
                new Date(w.valid_from).getTime() <= now &&
                new Date(w.valid_to).getTime() >= now;
              return (
                <Card key={w.id} className="border-border bg-surface">
                  <CardContent className="flex items-center justify-between gap-3 py-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-block h-2.5 w-2.5 rounded-full ${LEVEL_DOT[w.level]}`}
                        />
                        <h3 className="truncate font-semibold text-foreground">{w.title}</h3>
                        {active ? (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">
                            Aktívna
                          </span>
                        ) : (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                            Neaktívna
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {LEVEL_LABEL[w.level] ?? w.level} • do{" "}
                        {new Date(w.valid_to).toLocaleString("sk-SK", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link to="/admin/vystrahy/$id" params={{ id: w.id }}>
                          <PencilIcon className="mr-1 h-4 w-4" />
                          Upraviť
                        </Link>
                      </Button>
                      <Button variant="destructive" size="sm" onClick={() => handleDelete(w.id)}>
                        <TrashIcon className="mr-1 h-4 w-4" />
                        Zmazať
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {rows && rows.length === 0 && (
              <p className="text-muted-foreground">Zatiaľ tu nie sú žiadne výstrahy.</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}