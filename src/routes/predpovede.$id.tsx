import { createFileRoute, Link, notFound, useLocation } from "@tanstack/react-router";
import { RichContent } from "@/components/RichContent";
import { stripImageMarkers } from "@/lib/inline-images";
import { getPublicForecastById } from "@/lib/forecasts.functions";
import { ArrowLeftIcon } from "lucide-react";
import { useT } from "@/i18n";
import { Button } from "@/components/ui/button";
import { ViewCounter } from "@/components/ViewCounter";
import ShareButtons from "@/components/ShareButtons";
import { forecastOgMeta } from "@/lib/og-image";

export const Route = createFileRoute("/predpovede/$id")({
  loader: async ({ params }) => {
    const forecast = await getPublicForecastById({ data: { id: params.id } });
    if (!forecast) throw notFound();
    return { forecast };
  },
  head: ({ params, loaderData }) => {
    const f = loaderData?.forecast as
      | {
          title?: string | null;
          content?: string | null;
          image_url?: string | null;
          published_at?: string;
        }
      | undefined;
    if (!f) {
      return {
        meta: [
          { title: "Predpoveď nie je dostupná | Severe Weather Slovakia" },
          { name: "robots", content: "noindex" },
        ],
      };
    }
    const heading = f.title?.trim() || "Predpoveď počasia";
    const description =
      stripImageMarkers(f.content ?? "")
        .replace(/<[^>]*>/g, "")
        .slice(0, 155) || "Aktuálna predpoveď počasia pre Slovensko.";
    const image =
      typeof f.image_url === "string" && f.image_url.startsWith("http") ? f.image_url : null;
    return {
      meta: [
        { title: `${heading} | Severe Weather Slovakia` },
        { name: "description", content: description },
        { property: "og:title", content: heading },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
        { property: "og:url", content: `https://swsko.sk/predpovede/${params.id}` },
        ...forecastOgMeta(params.id),
      ],
      links: [{ rel: "canonical", href: `https://swsko.sk/predpovede/${params.id}` }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: heading,
            description,
            datePublished: f.published_at,
            ...(image ? { image: [image] } : {}),
            publisher: { "@type": "Organization", name: "Severe Weather Slovakia" },
          }),
        },
      ],
    };
  },
  component: ForecastDetailPage,
  errorComponent: ForecastErrorComponent,
  notFoundComponent: ForecastNotFoundComponent,
});

function ForecastErrorComponent() {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
      {t("page.predpovede.detail.error")}
    </div>
  );
}

function ForecastNotFoundComponent() {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
      {t("page.predpovede.detail.notFound")}
    </div>
  );
}

function ForecastDetailPage() {
  const { forecast } = Route.useLoaderData();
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
          <Link to="/predpovede" className="inline-flex items-center gap-2">
            <ArrowLeftIcon className="h-4 w-4" />
            {t("page.predpovede.back")}
          </Link>
        </Button>

        <header className="mb-8">
          <time className="text-xs uppercase tracking-widest text-muted-foreground">
            {new Date(forecast.published_at).toLocaleString("sk-SK", {
              timeZone: "Europe/Bratislava",
              dateStyle: "long",
              timeStyle: "short",
            })}
          </time>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {forecast.title}
          </h1>
        </header>

        {forecast.image_url && (
          <div className="mb-8 overflow-hidden rounded-2xl border border-border">
            <img src={forecast.image_url} alt={forecast.title} className="w-full" />
          </div>
        )}

        <div className="text-base leading-relaxed text-foreground/90">
          <RichContent content={forecast.content ?? ""} paragraphClassName="mb-4" preWrap />
        </div>

        <div className="mt-10 border-t border-border pt-4">
          <ViewCounter type="forecast" id={forecast.id} />
        </div>

        <div className="mt-6">
          <ShareButtons
            url={shareUrl}
            title={forecast.title}
            description={stripImageMarkers(forecast.content ?? "")
              .replace(/<[^>]*>/g, "")
              .slice(0, 160)}
          />
        </div>
      </article>
    </main>
  );
}
