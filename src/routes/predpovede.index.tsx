import { createFileRoute, Link } from "@tanstack/react-router";
import { stripImageMarkers } from "@/lib/inline-images";
import { EmptyState } from "@/components/DataState";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listPublishedForecasts, type Forecast } from "@/lib/forecasts.functions";
import { CloudSun } from "lucide-react";
import { useT } from "@/i18n";
import { forecastOgMeta, todayKey } from "@/lib/og-image";

const forecastsQuery = (fetcher: () => Promise<Forecast[]>) =>
  queryOptions({ queryKey: ["forecasts", "published"], queryFn: fetcher });

export const Route = createFileRoute("/predpovede/")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(forecastsQuery(() => listPublishedForecasts()));
  },
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/predpovede" },
      { title: "Predpovede počasia | Severe Weather Slovakia" },
      {
        name: "description",
        content: "Aktuálne predpovede počasia pre Slovensko od tímu Severe Weather Slovakia.",
      },
      { property: "og:title", content: "Predpovede počasia" },
      {
        property: "og:description",
        content: "Aktuálne predpovede počasia pre Slovensko.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...forecastOgMeta(todayKey()),
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/predpovede" }],
  }),
  component: ForecastsPage,
  errorComponent: ForecastsErrorComponent,
  notFoundComponent: () => null,
});

function ForecastsErrorComponent() {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
      {t("page.predpovede.error")}
    </div>
  );
}

function ForecastsPage() {
  const t = useT();
  const fetcher = useServerFn(listPublishedForecasts);
  const { data } = useSuspenseQuery(forecastsQuery(() => fetcher()));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-10 flex items-start gap-4">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CloudSun className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("page.predpovede.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("page.predpovede.subtitle")}</p>
        </div>
      </header>

      {data.length === 0 ? (
        <EmptyState
          title={t("page.predpovede.empty.title")}
          description={t("page.predpovede.empty.desc")}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((f) => (
            <Link
              key={f.id}
              to="/predpovede/$id"
              params={{ id: f.id }}
              className="group overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
            >
              {f.image_url && (
                <div className="aspect-video overflow-hidden">
                  <img
                    src={f.image_url}
                    alt={f.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                </div>
              )}
              <div className="p-5">
                <time className="text-xs uppercase tracking-widest text-muted-foreground">
                  {new Date(f.published_at).toLocaleString("sk-SK", {
                    timeZone: "Europe/Bratislava",
                    dateStyle: "long",
                    timeStyle: "short",
                  })}
                </time>
                <h2 className="mt-1 text-lg font-semibold group-hover:text-primary">{f.title}</h2>
                <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                  {stripImageMarkers(f.content).replace(/\n/g, " ")}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
