import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2Icon } from "lucide-react";
import { usePageView } from "@/components/ViewCounter";
import { listStories } from "@/lib/weather-stories.functions";
import { STORY_LABEL, storyPeriod } from "@/lib/weather-story";

const DESCRIPTION =
  "Prehraj si, ako postupoval silný vietor, búrky, dážď alebo zmena teplôt na Slovensku. Mapa, časová os a hodnoty pre tvoje okolie.";

export const Route = createFileRoute("/pribehy/")({
  head: () => ({
    meta: [
      { title: "Príbehy počasia — Severe Weather Slovakia" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Príbehy počasia — SWS" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/pribehy" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/pribehy" }],
  }),
  component: StoriesPage,
});

function StoriesPage() {
  usePageView("page", "pribehy");
  const load = useServerFn(listStories);
  const { data, isLoading, error } = useQuery({
    queryKey: ["weather-stories"],
    queryFn: () => load(),
    staleTime: 5 * 60_000,
  });
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Príbehy počasia</h1>
      <p className="mt-1 max-w-[62ch] text-muted-foreground">
        Prehraj si, ako išla výrazná udalosť za sebou, a pozri sa, aké to bolo u teba.
      </p>
      {isLoading && (
        <div className="mt-10 flex justify-center">
          <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Príbehy sa nepodarilo načítať. Skús to o chvíľu znova.
        </p>
      )}
      {data?.length === 0 && (
        <p className="mt-6 text-muted-foreground">
          Zatiaľ tu nič nie je. Prvý príbeh pribudne po najbližšej výraznej udalosti.
        </p>
      )}
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((s) => (
          <li key={s.id}>
            <Link
              to="/pribehy/$slug"
              params={{ slug: s.slug }}
              className="group block overflow-hidden rounded-xl border border-border/60 bg-card/50 transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-ring"
            >
              {s.image_url && (
                <img
                  src={s.image_url}
                  alt=""
                  loading="lazy"
                  width={1080}
                  height={1080}
                  className="aspect-square w-full object-cover"
                />
              )}
              <div className="p-4">
                <p className="text-sm text-muted-foreground">
                  {STORY_LABEL[s.kind]}, {storyPeriod({ from: s.from_at, to: s.to_at })}
                </p>
                <h2 className="mt-1 text-lg font-semibold group-hover:text-primary">{s.title}</h2>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
