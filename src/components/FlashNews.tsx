import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Radio } from "lucide-react";
import { useState } from "react";
import { listActiveFlashNews } from "@/lib/flash-news.functions";
import { useT } from "@/i18n";
import type { CountryCode } from "@/lib/countries";

const TONE: Record<string, string> = {
  info: "border-primary/40 bg-primary/10 text-foreground",
  warning: "border-amber-500/40 bg-amber-500/10 text-foreground",
  danger: "border-destructive/50 bg-destructive/10 text-foreground",
};

const DOT: Record<string, string> = {
  info: "bg-primary",
  warning: "bg-amber-500",
  danger: "bg-destructive",
};

const SOURCE_BADGE: Record<string, string> = {
  article: "bg-sky-500/15 text-sky-700 ring-sky-500/30 dark:bg-sky-400/15 dark:text-sky-300",
  forecast:
    "bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:bg-emerald-400/15 dark:text-emerald-300",
  manual: "bg-muted text-muted-foreground ring-border",
};

/** Flash správy zvolenej krajiny (plus oznamy pre všetky krajiny). */
export default function FlashNews({ country = "SK" }: { country?: CountryCode }) {
  const t = useT();
  const fetchNews = useServerFn(listActiveFlashNews);
  const [showAll, setShowAll] = useState(false);
  const { data } = useQuery({
    queryKey: ["flash-news", country],
    queryFn: () => fetchNews({ data: { country } }),
    refetchInterval: 5 * 60_000,
    staleTime: 5 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  // Dáta pripraví server (routes/index.tsx), takže sa server a prehliadač zhodujú.
  if (!data || data.length === 0) return null;

  const visible = showAll ? data : data.slice(0, 3);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6">
      <div className="mb-3 flex items-center gap-2">
        <Radio className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          {t("home.flashNews.title")}
        </h2>
      </div>
      <ul className="space-y-2">
        {visible.map((n) => {
          const content = (
            <>
              <span
                className={`mt-1.5 h-2 w-2 shrink-0 animate-pulse rounded-full ${DOT[n.severity] ?? DOT["info"]}`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug">
                  <span className="mr-2 font-mono text-xs text-muted-foreground">
                    {new Date(n.published_at).toLocaleTimeString("sk-SK", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Europe/Bratislava",
                    })}
                  </span>
                  {n.message}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${SOURCE_BADGE[n.source] ?? SOURCE_BADGE["manual"]}`}
                  >
                    {t(`home.flashNews.source.${n.source}` as const)}
                  </span>
                  {n.link && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-background/70 px-2.5 py-1 text-xs font-semibold text-primary ring-1 ring-primary/30 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      {t(
                        /\/(blesky|vietor)$/.test(n.link)
                          ? "home.flashNews.onMap"
                          : "home.flashNews.readMore",
                      )}
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  )}
                </div>
              </div>
            </>
          );
          return (
            <li key={n.id}>
              {n.link ? (
                <a
                  href={n.link}
                  className={`group flex items-start gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-accent/40 ${TONE[n.severity] ?? TONE["info"]}`}
                >
                  {content}
                </a>
              ) : (
                <div
                  className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${TONE[n.severity] ?? TONE["info"]}`}
                >
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {data.length > 3 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-3 rounded-lg border border-border px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
        >
          {showAll
            ? t("home.flashNews.showLess")
            : t("home.flashNews.showAll", { count: data.length })}
        </button>
      )}
    </section>
  );
}
