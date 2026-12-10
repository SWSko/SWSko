import { createFileRoute, Link } from "@tanstack/react-router";
import { useT } from "@/i18n";
import { EmptyState } from "@/components/DataState";
import { listArticles, type ArticleListItem } from "@/lib/articles.functions";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { CompactListRow, LoadMore } from "@/components/CompactListRow";

const PAGE = 12;

export const Route = createFileRoute("/aktuality/")({
  component: AktualityPage,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/aktuality" },
      { title: "Aktuality | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Najnovšie aktuality, analýzy a správy o počasí a extrémnych meteorologických javoch na Slovensku.",
      },
      { property: "og:title", content: "Aktuality | Severe Weather Slovakia" },
      {
        property: "og:description",
        content:
          "Najnovšie aktuality, analýzy a správy o počasí a extrémnych meteorologických javoch na Slovensku.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/aktuality" }],
  }),
  loader: async () => ({ articles: await listArticles() }),
});

function formatDate(date: string | null) {
  if (!date) return "";
  return new Date(date).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function AktualityPage() {
  const { articles } = Route.useLoaderData() as { articles: ArticleListItem[] };
  const t = useT();
  const [shown, setShown] = useState(PAGE);
  const visible = articles.slice(0, shown);

  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:px-6 sm:py-12 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 sm:mb-10">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("page.aktuality.title")}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-muted-foreground sm:text-lg">
            {t("page.aktuality.subtitle")}
          </p>
        </header>

        {articles.length === 0 ? (
          <EmptyState
            title={t("page.aktuality.empty.title")}
            description={t("page.aktuality.empty.desc")}
          />
        ) : (
          <>
            <ul className="space-y-2 sm:hidden">
              {visible.map((a) => (
                <CompactListRow
                  key={a.id}
                  link={{ to: "/aktuality/$slug", params: { slug: a.slug } }}
                  image={a.image_url}
                  title={a.title}
                  meta={
                    <>
                      {a.category?.name ?? t("page.aktuality.category.default")} ·{" "}
                      {formatDate(a.published_at)}
                    </>
                  }
                />
              ))}
            </ul>
            <div className="hidden gap-6 sm:grid sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((article) => (
                <Card
                  key={article.id}
                  className="group overflow-hidden border-border bg-surface transition hover:border-accent/40 hover:shadow-glow"
                >
                  {article.image_url && (
                    <div className="aspect-video overflow-hidden">
                      <img
                        src={article.image_url}
                        alt={article.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    </div>
                  )}
                  <CardHeader className="pb-2">
                    <div className="mb-2 flex items-center gap-2 text-xs text-accent">
                      <span className="rounded-full bg-accent/10 px-2 py-1 font-medium">
                        {article.category?.name ?? t("page.aktuality.category.default")}
                      </span>
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <CalendarIcon className="h-3 w-3" />
                        {formatDate(article.published_at)}
                      </span>
                    </div>
                    <Link
                      to="/aktuality/$slug"
                      params={{ slug: article.slug }}
                      className="text-xl font-semibold text-foreground transition hover:text-accent"
                    >
                      {article.title}
                    </Link>
                  </CardHeader>
                  <CardContent>
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {article.perex || t("page.aktuality.perexFallback")}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <LoadMore
              shown={shown}
              total={articles.length}
              onMore={() => setShown((n) => n + PAGE)}
            />
          </>
        )}
      </div>
    </main>
  );
}
