import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Newspaper } from "lucide-react";
import { articleDate } from "@/lib/article-date";
import { listLatestArticles } from "@/lib/articles.functions";
import { useT } from "@/i18n";

/** Tri najnovšie aktuality ako malé okná na úvode. */
export default function HomeLatestArticles() {
  const t = useT();
  const fetchLatest = useServerFn(listLatestArticles);
  const { data } = useQuery({
    queryKey: ["latest-articles"],
    queryFn: () => fetchLatest(),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  if (!data?.length) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-muted-foreground">{t("home.latestArticles")}</h2>
        <Link to="/aktuality" className="py-1 text-xs text-primary hover:underline">
          {t("home.allArticles")}
        </Link>
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        {data.map((a) => (
          <li key={a.id} className="min-w-0">
            <Link
              to="/aktuality/$slug"
              params={{ slug: a.slug }}
              className="flex h-full items-center gap-3 rounded-xl border border-border bg-card/60 p-2 transition-colors hover:border-primary/50 hover:bg-accent/30"
            >
              {a.image_url ? (
                <img
                  src={a.image_url}
                  alt=""
                  loading="lazy"
                  className="h-14 w-20 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg bg-muted/40">
                  <Newspaper className="h-5 w-5 text-muted-foreground" aria-hidden />
                </span>
              )}
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-semibold leading-snug">{a.title}</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  {articleDate(a.published_at)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
