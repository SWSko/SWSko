import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { getPublicForecastById } from "@/lib/forecasts.functions";
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ViewCounter } from "@/components/ViewCounter";

export const Route = createFileRoute("/predpovede/$id")({
  head: () => ({
    meta: [
      { title: "Predpoveď počasia | Severe Weather Slovakia" },
      { name: "description", content: "Detail predpovede počasia pre Slovensko." },
      { property: "og:title", content: "Predpoveď počasia | Severe Weather Slovakia" },
      { property: "og:description", content: "Detail predpovede počasia pre Slovensko." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ params }) => {
    const forecast = await getPublicForecastById({ data: { id: params.id } });
    if (!forecast) throw notFound();
    return { forecast };
  },
  component: ForecastDetailPage,
  errorComponent: () => (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
      Predpoveď sa nepodarilo načítať.
    </div>
  ),
  notFoundComponent: () => (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
      Takáto predpoveď neexistuje.
    </div>
  ),
});

function ForecastDetailPage() {
  const { forecast } = Route.useLoaderData();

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
            Späť na predpovede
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

        <div className="whitespace-pre-wrap text-base leading-relaxed text-foreground/90">
          {forecast.content}
        </div>

        <div className="mt-10 border-t border-border pt-4">
          <ViewCounter type="forecast" id={forecast.id} />
        </div>
      </article>
    </main>
  );
}
