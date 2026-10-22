import { createFileRoute, Link } from "@tanstack/react-router";
import { stripImageMarkers } from "@/lib/inline-images";
import { useT } from "@/i18n";
import { EmptyState } from "@/components/DataState";
import { listEncyclopediaEntries, type EncyclopediaListItem } from "@/lib/encyclopedia.functions";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { BookOpenIcon } from "lucide-react";

export const Route = createFileRoute("/encyklopedia/")({
  component: EncyclopediaPage,
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/encyklopedia" },
      { title: "SWSkopédia | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "SWSkopédia – encyklopédia meteorologických javov, pojmov a konceptov pre slovenských weather nadšencov.",
      },
      { property: "og:title", content: "SWSkopédia | Severe Weather Slovakia" },
      {
        property: "og:description",
        content:
          "Encyklopédia meteorologických javov, pojmov a konceptov pre slovenských weather nadšencov.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/encyklopedia" }],
  }),
  loader: async () => ({ entries: await listEncyclopediaEntries() }),
});

function EncyclopediaPage() {
  const { entries } = Route.useLoaderData() as { entries: EncyclopediaListItem[] };
  const t = useT();

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("page.encyklopedia.title")}
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{t("page.encyklopedia.subtitle")}</p>
        </header>

        {entries.length === 0 ? (
          <EmptyState
            title={t("page.encyklopedia.empty.title")}
            description={t("page.encyklopedia.empty.desc")}
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((entry) => (
              <Card
                key={entry.id}
                className="group overflow-hidden border-border bg-surface transition hover:border-accent/40 hover:shadow-glow"
              >
                {entry.image_url && (
                  <div className="aspect-video overflow-hidden">
                    <img
                      src={entry.image_url}
                      alt={entry.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  </div>
                )}
                <CardHeader className="pb-2">
                  <div className="mb-2 flex items-center gap-2 text-xs text-accent">
                    <span className="rounded-full bg-accent/10 px-2 py-1 font-medium">
                      {entry.category?.name ?? t("page.encyklopedia.category.default")}
                    </span>
                  </div>
                  <Link
                    to="/encyklopedia/$slug"
                    params={{ slug: entry.slug }}
                    className="text-xl font-semibold text-foreground transition hover:text-accent"
                  >
                    {entry.title}
                  </Link>
                </CardHeader>
                <CardContent>
                  <p className="line-clamp-3 text-sm text-muted-foreground">
                    {stripImageMarkers(entry.content).substring(0, 160).replace(/\n/g, " ")}
                    {entry.content.length > 160 ? "…" : ""}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
