import { createFileRoute, Link } from "@tanstack/react-router";
import { listDailySummaries, type ArticleListItem } from "@/lib/articles.functions";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CalendarIcon } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";

export const Route = createFileRoute("/suhrny")({
  component: SuhrnyPage,
  head: () => ({
    meta: [
      { title: "Súhrny dňa — archív počasia na Slovensku | SWS" },
      {
        name: "description",
        content:
          "Archív denných súhrnov počasia na Slovensku — teplotné extrémy, búrky, vietor a zrážky deň po dni.",
      },
      { property: "og:title", content: "Súhrny dňa — archív počasia na Slovensku" },
      {
        property: "og:description",
        content: "Denné súhrny počasia s extrémami, búrkami a hláseniami z celého Slovenska.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async () => ({ summaries: await listDailySummaries() }),
});

function formatDate(date: string | null) {
  if (!date) return "";
  return new Date(date).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Zoskupí súhrny podľa mesiaca, aby sa archív dal ľahko prechádzať. */
function groupByMonth(items: ArticleListItem[]) {
  const groups = new Map<string, ArticleListItem[]>();
  for (const item of items) {
    const d = new Date(item.published_at ?? item.created_at);
    const key = d.toLocaleDateString("sk-SK", { month: "long", year: "numeric" });
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.entries()];
}

function SuhrnyPage() {
  usePageView("page", "suhrny");
  const { summaries } = Route.useLoaderData() as { summaries: ArticleListItem[] };
  const groups = groupByMonth(summaries);

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Súhrny dňa
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
            Archív denných súhrnov počasia — teplotné extrémy, búrky, vietor a hlásenia z okresov,
            deň po dni.
          </p>
        </header>

        {summaries.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-center">
            <p className="text-muted-foreground">Zatiaľ tu nie je žiadny súhrn dňa.</p>
          </div>
        ) : (
          <div className="space-y-10">
            {groups.map(([month, items]) => (
              <section key={month}>
                <h2 className="mb-4 text-lg font-semibold capitalize text-foreground">{month}</h2>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((article) => (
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
                        <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                          <CalendarIcon className="h-3 w-3" />
                          {formatDate(article.published_at)}
                        </div>
                        <Link
                          to="/aktuality/$slug"
                          params={{ slug: article.slug }}
                          className="text-lg font-semibold text-foreground transition hover:text-accent"
                        >
                          {article.title}
                        </Link>
                      </CardHeader>
                      <CardContent>
                        <p className="line-clamp-3 text-sm text-muted-foreground">
                          {article.perex || "Prečítajte si celý súhrn dňa."}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        <div className="mt-10">
          <ShareButtons
            url="https://swsko.sk/suhrny"
            title="Súhrny dňa — archív počasia na Slovensku"
          />
        </div>
      </div>
    </main>
  );
}
