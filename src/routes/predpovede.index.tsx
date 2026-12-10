import ForecastTabs from "@/components/ForecastTabs";
import { createFileRoute, Link } from "@tanstack/react-router";
import { stripImageMarkers } from "@/lib/inline-images";
import { EmptyState } from "@/components/DataState";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listPublishedForecasts, type Forecast } from "@/lib/forecasts.functions";
import { CloudSun } from "lucide-react";
import { useState } from "react";
import { CompactListRow, LoadMore } from "@/components/CompactListRow";

const PAGE = 12;
const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("sk-SK", {
    timeZone: "Europe/Bratislava",
    dateStyle: "medium",
    timeStyle: "short",
  });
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
  const rest = data.slice(1);
  const [shown, setShown] = useState(PAGE);
  const forecastCard = (f: Forecast, featured: boolean) => (
    <Link
      key={f.id}
      to="/predpovede/$id"
      params={{ id: f.id }}
      className="group overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
    >
      {f.image_url && (
        <div
          className={`overflow-hidden ${featured ? "aspect-video sm:aspect-[21/9]" : "aspect-video"}`}
        >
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
        <h2
          className={`mt-1 font-semibold group-hover:text-primary ${featured ? "text-xl sm:text-2xl" : "text-lg"}`}
        >
          {f.title}
        </h2>
        <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
          {stripImageMarkers(f.content).replace(/\n/g, " ")}
        </p>
      </div>
    </Link>
  );

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-14">
      <ForecastTabs active="sws" className="mb-4 sm:mb-6" />
      <header className="mb-6 flex items-start gap-4 sm:mb-10">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <CloudSun className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("page.predpovede.title")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("page.predpovede.subtitle")}</p>
        </div>
      </header>

      {data.length === 0 ? (
        <EmptyState
          title={t("page.predpovede.empty.title")}
          description={t("page.predpovede.empty.desc")}
        />
      ) : (
        <>
          {/* najnovšia predpoveď vždy navrchu ako veľká karta */}
          <div className="mb-6">{forecastCard(data[0]!, true)}</div>
          {rest.length ? (
            <>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Staršie predpovede
              </h2>
              <ul className="space-y-2 sm:hidden">
                {rest.slice(0, shown).map((f) => (
                  <CompactListRow
                    key={f.id}
                    link={{ to: "/predpovede/$id", params: { id: f.id } }}
                    image={f.image_url}
                    title={f.title}
                    meta={fmtWhen(f.published_at)}
                  />
                ))}
              </ul>
              <div className="hidden gap-6 sm:grid sm:grid-cols-2 lg:grid-cols-3">
                {rest.slice(0, shown).map((f) => forecastCard(f, false))}
              </div>
              <LoadMore
                shown={shown}
                total={rest.length}
                onMore={() => setShown((n) => n + PAGE)}
              />
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
