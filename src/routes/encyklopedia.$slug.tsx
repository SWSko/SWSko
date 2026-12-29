import { createFileRoute, Link, notFound, redirect, useLocation } from "@tanstack/react-router";
import { RichContent } from "@/components/RichContent";
import { stripImageMarkers } from "@/lib/inline-images";
import { useT } from "@/i18n";
import { renamedEntrySlug } from "@/lib/renamed-slugs";
import { getEncyclopediaEntryBySlug } from "@/lib/encyclopedia.functions";
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ViewCounter } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";

export const Route = createFileRoute("/encyklopedia/$slug")({
  component: EncyclopediaDetailPage,
  loader: async ({ params }) => {
    const entry = await getEncyclopediaEntryBySlug({ data: { slug: params.slug } });
    if (!entry) {
      const renamed = renamedEntrySlug(params.slug);
      if (renamed) {
        throw redirect({
          to: "/encyklopedia/$slug",
          params: { slug: renamed },
          statusCode: 301,
        });
      }
      throw notFound();
    }
    return { entry };
  },
  head: ({ params, loaderData }) => {
    const entry = loaderData?.entry;
    if (!entry) {
      return {
        meta: [
          { title: "Heslo nie je dostupné | SWSkopédia" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const description =
      stripImageMarkers(entry.content ?? "")
        .replace(/<[^>]*>/g, "")
        .slice(0, 155) || "Heslo z meteorologickej encyklopédie SWSkopédia.";
    const image =
      typeof entry.image_url === "string" && entry.image_url.startsWith("http")
        ? entry.image_url
        : null;
    return {
      meta: [
        { title: `${entry.title} | SWSkopédia | Severe Weather Slovakia` },
        { name: "description", content: description },
        { property: "og:title", content: entry.title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
        { property: "og:url", content: `https://swsko.sk/encyklopedia/${params.slug}` },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: `https://swsko.sk/encyklopedia/${params.slug}` }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "DefinedTerm",
            name: entry.title,
            description,
            inDefinedTermSet: "SWSkopédia",
          }),
        },
      ],
    };
  },
});

function EncyclopediaDetailPage() {
  const { entry } = Route.useLoaderData() as {
    entry: {
      id: string;
      title: string;
      slug: string;
      content: string;
      image_url: string | null;
      status: string;
      published_at: string | null;
      created_at: string;
      author_id: string | null;
      category_id: string | null;
      category: { id: string; name: string; slug: string } | null;
    };
  };
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const t = useT();

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <article className="mx-auto max-w-4xl">
        <Button
          variant="ghost"
          asChild
          className="mb-6 text-muted-foreground hover:text-foreground"
        >
          <Link to="/encyklopedia" className="inline-flex items-center gap-2">
            <ArrowLeftIcon className="h-4 w-4" />
            {t("page.encyklopedia.back")}
          </Link>
        </Button>

        <header className="mb-8">
          <div className="mb-4 inline-flex items-center gap-2 text-sm text-accent">
            <span className="rounded-full bg-accent/10 px-3 py-1 font-medium">
              {entry.category?.name ?? t("page.encyklopedia.category.default")}
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {entry.title}
          </h1>
        </header>

        {entry.image_url && (
          <div className="mb-8 overflow-hidden rounded-2xl border border-border">
            <img
              src={entry.image_url}
              alt={entry.title}
              className="w-full object-cover"
              loading="eager"
            />
          </div>
        )}

        <div className="prose prose-invert prose-lg max-w-none text-foreground">
          <RichContent content={entry.content} />
        </div>

        <div className="mt-10 border-t border-border pt-4">
          <ViewCounter type="encyclopedia" id={entry.id} />
        </div>

        <div className="mt-6">
          <ShareButtons
            url={shareUrl}
            title={entry.title}
            description={stripImageMarkers(entry.content).slice(0, 160)}
          />
        </div>
      </article>
    </main>
  );
}
