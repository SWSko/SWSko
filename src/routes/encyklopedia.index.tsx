import { createFileRoute, Link } from "@tanstack/react-router";
import { stripImageMarkers } from "@/lib/inline-images";
import { useT } from "@/i18n";
import { EmptyState } from "@/components/DataState";
import { listEncyclopediaEntries, type EncyclopediaListItem } from "@/lib/encyclopedia.functions";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompactListRow } from "@/components/CompactListRow";

const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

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
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const categories = useMemo(
    () => [
      ...new Map(
        entries.filter((e) => e.category).map((e) => [e.category!.id, e.category!.name]),
      ).entries(),
    ],
    [entries],
  );
  const filtered = useMemo(() => {
    const nq = norm(q.trim());
    return entries.filter(
      (e) =>
        (!cat || e.category?.id === cat) &&
        (!nq || norm(e.title).includes(nq) || norm(e.content).includes(nq)),
    );
  }, [entries, q, cat]);

  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:px-6 sm:py-12 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 sm:mb-10">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("page.encyklopedia.title")}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-muted-foreground sm:text-lg">
            {t("page.encyklopedia.subtitle")}
          </p>
        </header>

        {entries.length > 0 ? (
          <div className="mb-6 space-y-3">
            <label className="relative block max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Hľadať pojem…"
                aria-label="Hľadať v encyklopédii"
                className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
              />
            </label>
            {categories.length > 1 ? (
              <div className="flex flex-wrap gap-1.5" aria-label="Kategórie">
                <Button
                  size="sm"
                  variant={cat === null ? "default" : "outline"}
                  onClick={() => setCat(null)}
                >
                  Všetko
                </Button>
                {categories.map(([id, name]) => (
                  <Button
                    key={id}
                    size="sm"
                    variant={cat === id ? "default" : "outline"}
                    onClick={() => setCat(id)}
                  >
                    {name}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {entries.length === 0 ? (
          <EmptyState
            title={t("page.encyklopedia.empty.title")}
            description={t("page.encyklopedia.empty.desc")}
          />
        ) : (
          <>
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Nič sme nenašli.</p>
            ) : null}
            <ul className="space-y-2 sm:hidden">
              {filtered.map((e) => (
                <CompactListRow
                  key={e.id}
                  link={{ to: "/encyklopedia/$slug", params: { slug: e.slug } }}
                  image={e.image_url}
                  title={e.title}
                  meta={e.category?.name ?? t("page.encyklopedia.category.default")}
                />
              ))}
            </ul>
            <div className="hidden gap-6 sm:grid sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((entry) => (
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
          </>
        )}
      </div>
    </main>
  );
}
