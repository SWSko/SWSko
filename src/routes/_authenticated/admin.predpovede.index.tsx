import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listAllForecasts, deleteForecast } from "@/lib/forecasts.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlusIcon, PencilIcon, TrashIcon, Loader2Icon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/predpovede/")({
  component: AdminForecastsPage,
  head: () => ({
    meta: [
      { title: "Správa predpovedí | Severe Weather Slovakia" },
      { name: "description", content: "Administrácia predpovedí počasia." },
    ],
  }),
});

function AdminForecastsPage() {
  const fetchAll = useServerFn(listAllForecasts);
  const remove = useServerFn(deleteForecast);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-forecasts"],
    queryFn: () => fetchAll(),
  });

  async function handleDelete(id: string) {
    if (!confirm("Naozaj chceš zmazať túto predpoveď?")) return;
    await remove({ data: { id } });
    await refetch();
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-3xl font-bold text-foreground">Správa predpovedí</h1>
          <Button asChild>
            <Link to="/admin/predpovede/$id" params={{ id: "nova" }}>
              <PlusIcon className="mr-2 h-4 w-4" />
              Nová predpoveď
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <Loader2Icon className="h-8 w-8 animate-spin text-primary" />
        ) : (
          <div className="space-y-4">
            {data?.map((f) => (
              <Card key={f.id} className="border-border bg-card">
                <CardContent className="flex items-center justify-between gap-4 py-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-foreground">{f.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {f.is_published ? "Publikované" : "Koncept"} •{" "}
                      {new Date(f.published_at).toLocaleString("sk-SK", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/admin/predpovede/$id" params={{ id: f.id }}>
                        <PencilIcon className="mr-1 h-4 w-4" />
                        Upraviť
                      </Link>
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => handleDelete(f.id)}>
                      <TrashIcon className="mr-1 h-4 w-4" />
                      Zmazať
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {data && data.length === 0 && (
              <p className="text-sm text-muted-foreground">Zatiaľ tu nie sú žiadne predpovede.</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
