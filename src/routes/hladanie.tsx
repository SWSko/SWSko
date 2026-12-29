import { createFileRoute, Link } from "@tanstack/react-router";
import { EmptyState } from "@/components/DataState";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { searchSite } from "@/lib/search.functions";
import { Search, Loader2, MapPin } from "lucide-react";
import { districtList } from "@/lib/district-lookup";
import { loadObce, searchPlaces, type Obec } from "@/lib/place-search";
import { okresToSlug } from "@/lib/okres-slug";
import { useT } from "@/i18n";

export const Route = createFileRoute("/hladanie")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search["q"] === "string" ? (search["q"] as string) : "",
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

function SearchPage() {
  const t = useT();
  const KIND_LABEL: Record<string, string> = {
    article: t("page.hladanie.kind.article"),
    encyclopedia: t("page.hladanie.kind.encyclopedia"),
    forecast: t("page.hladanie.kind.forecast"),
  };
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [term, setTerm] = useState(q);

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["search", q],
    queryFn: () => searchSite({ data: { q } }),
    enabled: q.trim().length >= 2,
    staleTime: 60_000,
  });

  // obce a okresy → predpoveď okresu (hľadá sa v prehliadači, bez servera)
  const [obce, setObce] = useState<Obec[] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2 || obce) return;
    let live = true;
    void loadObce().then((list) => {
      if (live) setObce(list);
    });
    return () => {
      live = false;
    };
  }, [q, obce]);
  const places = useMemo(
    () => (q.trim().length >= 2 ? searchPlaces(districtList("SK"), obce, q).slice(0, 6) : []),
    [q, obce],
  );

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="mb-4 text-2xl font-bold tracking-tight">{t("page.hladanie.title")}</h1>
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
            placeholder={t("page.hladanie.placeholder")}
            aria-label={t("page.hladanie.ariaLabel")}
            className="w-full rounded-md border border-border bg-background py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          {t("page.hladanie.submit")}
        </button>
      </form>

      {places.length ? (
        <section className="mb-6" aria-label="Predpoveď pre obec alebo okres">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Predpoveď počasia
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {places.map((p) => (
              <li key={p.key}>
                <Link
                  {...(p.obec
                    ? {
                        to: "/pocasie/$okres/$obec" as const,
                        params: { okres: okresToSlug(p.okres), obec: okresToSlug(p.obec) },
                      }
                    : {
                        to: "/pocasie/$okres" as const,
                        params: { okres: okresToSlug(p.okres) },
                      })}
                  className="flex items-center gap-2 rounded-lg border border-border bg-card/40 p-3 text-sm transition-colors hover:border-primary/60"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-primary" />
                  <span className="font-semibold text-foreground">{p.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {p.sub ?? "okres · na 7 dní"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {q.trim().length < 2 ? (
        <p className="text-sm text-muted-foreground">{t("page.hladanie.minChars")}</p>
      ) : isFetching ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : isError ? (
        <div role="alert" className="py-8 text-center text-sm text-muted-foreground">
          <p>Vyhľadávanie sa nepodarilo načítať.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-md border border-border px-4 py-2 font-medium text-foreground hover:bg-accent"
          >
            Skúsiť znova
          </button>
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState
          title={t("page.hladanie.empty.title", { q })}
          description={t("page.hladanie.empty.desc")}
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
              {hit.perex ? <p className="mt-1 text-sm text-muted-foreground">{hit.perex}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
