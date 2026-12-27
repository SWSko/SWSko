import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listAllArticles, deleteArticle, type ArticleListItem } from "@/lib/articles.functions";
import { MUSE_AUTHOR } from "@/lib/muse-article";
import { AI_ARTICLE_AUTHOR } from "@/lib/ai-article";
import { AiArticleButton } from "@/components/admin/AiArticleButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlusIcon, PencilIcon, TrashIcon, Loader2Icon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/articles/")({
  component: AdminArticlesPage,
  head: () => ({
    meta: [
      { title: "Správa aktualít | Severe Weather Slovakia" },
      { name: "description", content: "Administrácia aktualít a článkov." },
    ],
  }),
});

const STATUS_LABEL: Record<string, string> = {
  published: "Publikované",
  draft: "Koncept",
  archived: "Archivované",
};

function AdminArticlesPage() {
  const fetchArticles = useServerFn(listAllArticles);
  const removeArticle = useServerFn(deleteArticle);

  const {
    data: articles,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["admin-articles"],
    queryFn: () => fetchArticles(),
  });

  async function handleDelete(id: string) {
    if (!confirm("Naozaj chceš zmazať tento článok?")) return;
    await removeArticle({ data: { id } });
    await refetch();
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-bold text-foreground">Správa aktualít</h1>
          <div className="flex flex-wrap gap-2">
            <AiArticleButton />
            <Button asChild>
              <Link to="/admin/articles/$slug" params={{ slug: "novy" }}>
                <PlusIcon className="mr-2 h-4 w-4" />
                Nový článok
              </Link>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <Loader2Icon className="h-8 w-8 animate-spin text-accent" />
        ) : (
          <div className="space-y-4">
            {(articles as ArticleListItem[] | undefined)?.map((article) => (
              <Card key={article.id} className="border-border bg-surface">
                <CardContent className="flex items-center justify-between py-4">
                  <div>
                    <h3 className="font-semibold text-foreground">{article.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {STATUS_LABEL[article.status] ?? "Koncept"} •{" "}
                      {article.category?.name ?? "Bez kategórie"}
                      {article.author_name === MUSE_AUTHOR ? " • napísal Muse (AI)" : null}
                      {article.author_name === AI_ARTICLE_AUTHOR
                        ? " • napísala AI z modelov"
                        : null}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/admin/articles/$slug" params={{ slug: article.slug }}>
                        <PencilIcon className="mr-1 h-4 w-4" />
                        Upraviť
                      </Link>
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(article.id)}
                    >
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
