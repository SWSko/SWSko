import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listAllEncyclopediaEntries, deleteEncyclopediaEntry } from "@/lib/encyclopedia.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlusIcon, PencilIcon, TrashIcon, Loader2Icon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/encyklopedia/")({
  component: AdminEncyclopediaPage,
  head: () => ({
    meta: [
      { title: "Správa SWSkopédie | Severe Weather Slovakia" },
      { name: "description", content: "Administrácia záznamov encyklopédie." },
    ],
  }),
});

type EntryRow = {
  id: string;
  title: string;
  slug: string;
  status: string;
  category: { name: string } | null;
};

function AdminEncyclopediaPage() {
  const fetchEntries = useServerFn(listAllEncyclopediaEntries);
  const removeEntry = useServerFn(deleteEncyclopediaEntry);

  const {
    data: entries,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["admin-encyclopedia"],
    queryFn: () => fetchEntries(),
  });

  async function handleDelete(id: string) {
    if (!confirm("Naozaj chceš zmazať tento záznam?")) return;
    await removeEntry({ data: { id } });
    await refetch();
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-3xl font-bold text-foreground">Správa SWSkopédie</h1>
          <Button asChild>
            <Link to="/admin/encyklopedia/$slug" params={{ slug: "nove" }}>
              <PlusIcon className="mr-2 h-4 w-4" />
              Nový záznam
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <Loader2Icon className="h-8 w-8 animate-spin text-accent" />
        ) : (
          <div className="space-y-4">
            {(entries as EntryRow[] | undefined)?.map((entry) => (
              <Card key={entry.id} className="border-border bg-surface">
                <CardContent className="flex items-center justify-between py-4">
                  <div>
                    <h3 className="font-semibold text-foreground">{entry.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {entry.status === "published" ? "Publikované" : "Koncept"} •{" "}
                      {entry.category?.name ?? "Bez kategórie"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/admin/encyklopedia/$slug" params={{ slug: entry.slug }}>
                        <PencilIcon className="mr-1 h-4 w-4" />
                        Upraviť
                      </Link>
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => handleDelete(entry.id)}>
                      <TrashIcon className="mr-1 h-4 w-4" />
                      Zmazať
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
