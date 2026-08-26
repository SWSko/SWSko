import { createFileRoute, Link } from "@tanstack/react-router";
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

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            SWSkopédia
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
            Encyklopédia meteorologických javov, pojmov a konceptov. Všetko dôležité na jednom
            mieste.
          </p>
        </header>

        {entries.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-center">
            <p className="text-muted-foreground">
              Encyklopédia zatiaľ neobsahuje žiadne záznamy. Vráť sa čoskoro späť.
            </p>
          </div>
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
                      {entry.category?.name ?? "Všeobecné"}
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
                    {entry.content.substring(0, 160).replace(/\n/g, " ")}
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
