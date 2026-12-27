import { createFileRoute, Link, notFound, useLocation } from "@tanstack/react-router";
import { ArticleBody } from "@/components/ArticleBody";
import { stripImageMarkers } from "@/lib/inline-images";
import { useT } from "@/i18n";
import { getArticleBySlug } from "@/lib/articles.functions";
import { CalendarIcon, ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ViewCounter } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";

export const Route = createFileRoute("/aktuality/$slug")({
  component: ArticleDetailPage,
  loader: async ({ params }) => {
    const article = await getArticleBySlug({ data: { slug: params.slug } });
    if (!article) throw notFound();
    return { article };
  },
  head: ({ params, loaderData }) => {
    const article = loaderData?.article;
    if (!article) {
      return {
        meta: [
          { title: "Článok nie je dostupný | Severe Weather Slovakia" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const title = `${article.title} | Severe Weather Slovakia`;
    const description = stripImageMarkers(article.perex ?? article.content ?? "")
      .replace(/<[^>]*>/g, "")
      .slice(0, 155);
    const image =
      typeof article.image_url === "string" && article.image_url.startsWith("http")
        ? article.image_url
        : null;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: article.title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
        { property: "og:url", content: `https://swsko.sk/aktuality/${params.slug}` },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: `https://swsko.sk/aktuality/${params.slug}` }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            headline: article.title,
            description,
            datePublished: article.published_at ?? article.created_at,
            ...(image ? { image: [image] } : {}),
            publisher: { "@type": "Organization", name: "Severe Weather Slovakia" },
          }),
        },
      ],
    };
  },
});

function formatDate(date: string | null) {
  if (!date) return "";
  return new Date(date).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function ArticleDetailPage() {
  const { article } = Route.useLoaderData() as {
    article: {
      id: string;
      title: string;
      slug: string;
      perex: string | null;
      content: string;
      image_url: string | null;
      images: string[] | null;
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
          <Link to="/aktuality" className="inline-flex items-center gap-2">
            <ArrowLeftIcon className="h-4 w-4" />
            {t("page.aktuality.back")}
          </Link>
        </Button>

        <header className="mb-8">
          <div className="mb-4 flex items-center gap-3 text-sm text-accent">
            <span className="rounded-full bg-accent/10 px-3 py-1 font-medium">
              {article.category?.name ?? t("page.aktuality.category.default")}
            </span>
            <span className="flex items-center gap-1 text-muted-foreground">
              <CalendarIcon className="h-4 w-4" />
              {formatDate(article.published_at)}
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {article.title}
          </h1>
          {article.perex && <p className="mt-4 text-lg text-muted-foreground">{article.perex}</p>}
        </header>

        <div className="prose prose-invert prose-lg max-w-none text-foreground">
          <ArticleBody
            content={article.content}
            cover={
              article.image_url && (
                <div className="mb-8 overflow-hidden rounded-2xl border border-border">
                  <img
                    src={article.image_url}
                    alt={article.title}
                    className="w-full object-cover"
                    loading="eager"
                  />
                </div>
              )
            }
          />
        </div>

        {article.images && article.images.length > 0 && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {article.images.map((url, i) => (
              <img
                key={url + i}
                src={url}
                alt={t("page.aktuality.imageAlt", { title: article.title, n: i + 1 })}
                loading="lazy"
                className="w-full rounded-2xl border border-border object-cover"
              />
            ))}
          </div>
        )}

        <div className="mt-10 border-t border-border pt-4">
          <ViewCounter type="article" id={article.id} />
        </div>

        <div className="mt-6">
          <ShareButtons
            url={shareUrl}
            title={article.title}
            description={article.perex ?? undefined}
            variant="default"
          />
        </div>
      </article>
    </main>
  );
}
