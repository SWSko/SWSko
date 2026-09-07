import { createFileRoute, Link } from "@tanstack/react-router";
import { EmptyState } from "@/components/DataState";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { searchSite } from "@/lib/search.functions";
import { Search, Loader2 } from "lucide-react";

export const Route = createFileRoute("/hladanie")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search['q'] === "string" ? (search['q'] as string) : "",
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, follow" },
      { property: "og:url", content: "https://swsko.sk/hladanie" },
      { title: "Vyhľadávanie | Severe Weather Slovakia" },
      {
        name: "description",
        content: "Prehľadaj aktuality, SWSkopédiu a predpovede počasia na jednom mieste.",
      },
      { property: "og:title", content: "Vyhľadávanie — SWS" },
      {
        property: "og:description",
        content: "Nájdi články, hesla SWSkopédie a predpovede počasia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});

const KIND_LABEL: Record<string, string> = {
  article: "Aktualita",
  encyclopedia: "SWSkopédia",
  forecast: "Predpoveď",
};

function SearchPage() {
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [term, setTerm] = useState(q);

  const { data, isFetching } = useQuery({
    queryKey: ["search", q],
    queryFn: () => searchSite({ data: { q } }),
    enabled: q.trim().length >= 2,
    staleTime: 60_000,
  });

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Vyhľadávanie</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ search: { q: term } });
        }}
        className="mb-6 flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Hľadaj v aktualitách, SWSkopédii a predpovediach…"
            aria-label="Hľadaný výraz"
            className="w-full rounded-md border border-border bg-background py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Hľadať
        </button>
      </form>

      {q.trim().length < 2 ? (
        <p className="text-sm text-muted-foreground">Zadaj aspoň dva znaky.</p>
      ) : isFetching ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState
          title={`Pre „${q}" sme nič nenašli`}
          description="Skús iné slovo alebo kratší výraz."
        />
      ) : (
        <ul className="space-y-2">
          {data.map((hit) => (
            <li
              key={`${hit.kind}-${hit.slugOrId}`}
              className="rounded-lg border border-border bg-card/40 p-3"
            >
              <span className="text-[11px] uppercase tracking-wide text-primary">
                {KIND_LABEL[hit.kind]}
              </span>
              {hit.kind === "article" ? (
                <Link
                  to="/aktuality/$slug"
                  params={{ slug: hit.slugOrId }}
                  className="block text-sm font-semibold text-foreground hover:text-primary"
                >
                  {hit.title}
                </Link>
              ) : hit.kind === "encyclopedia" ? (
                <Link
                  to="/encyklopedia/$slug"
                  params={{ slug: hit.slugOrId }}
                  className="block text-sm font-semibold text-foreground hover:text-primary"
                >
                  {hit.title}
                </Link>
              ) : (
                <Link
                  to="/predpovede/$id"
                  params={{ id: hit.slugOrId }}
                  className="block text-sm font-semibold text-foreground hover:text-primary"
                >
                  {hit.title}
                </Link>
              )}
              {hit.perex ? (
                <p className="mt-1 text-sm text-muted-foreground">{hit.perex}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
