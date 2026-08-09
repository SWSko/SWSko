import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listArchivedReports, type ArchivedReport } from "@/lib/archive.functions";
import { JAV_TYPES, styleForJav } from "@/lib/jav-style";
import { Archive, Loader2 } from "lucide-react";

const RANGES = [
  { days: 1, label: "Dnes (24 h)" },
  { days: 7, label: "Tento týždeň" },
  { days: 30, label: "Posledných 30 dní" },
] as const;

export const Route = createFileRoute("/archiv")({
  head: () => ({
    meta: [
      { title: "Archív hlásení počasia | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Prehľad hlásení extrémneho počasia zo Slovenska za posledných 30 dní — filtruj podľa okresu a javu.",
      },
      { property: "og:title", content: "Archív hlásení počasia — SWS" },
      {
        property: "og:description",
        content: "Čo sa dialo dnes, tento týždeň a za posledných 30 dní na Slovensku.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ArchivePage,
});

function fmt(iso: string): string {
  return new Intl.DateTimeFormat("sk-SK", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  }).format(new Date(iso));
}

function ArchivePage() {
  const [days, setDays] = useState<number>(1);
  const [okres, setOkres] = useState<string>("");
  const [typ, setTyp] = useState<string>("");

  const { data, isFetching } = useQuery({
    queryKey: ["archive", days],
    queryFn: () => listArchivedReports({ data: { days } }),
    staleTime: 5 * 60_000,
  });

  const rows: ArchivedReport[] = useMemo(() => {
    let list = data ?? [];
    if (okres) list = list.filter((r) => r.okres === okres);
    if (typ) list = list.filter((r) => r.typ_javu === typ);
    return list;
  }, [data, okres, typ]);

  const okresy = useMemo(
    () => [...new Set((data ?? []).map((r) => r.okres).filter(Boolean) as string[])].sort(),
    [data],
  );

  const byTyp = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of rows) counts[r.typ_javu] = (counts[r.typ_javu] ?? 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [rows]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center gap-3">
        <Archive className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Archív hlásení</h1>
          <p className="text-sm text-muted-foreground">
            Hlásenia miznú z mapy po 45 minútach — tu ostávajú 30 dní.
          </p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <button
            key={r.days}
            type="button"
            onClick={() => setDays(r.days)}
            className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
              days === r.days
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        <select
          value={okres}
          onChange={(e) => setOkres(e.target.value)}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          aria-label="Filter podľa okresu"
        >
          <option value="">Všetky okresy</option>
          {okresy.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <select
          value={typ}
          onChange={(e) => setTyp(e.target.value)}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          aria-label="Filter podľa javu"
        >
          <option value="">Všetky javy</option>
          {JAV_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {byTyp.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {byTyp.map(([t, count]) => {
            const s = styleForJav(t);
            return (
              <span
                key={t}
                className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs"
                style={{ borderColor: `${s.color}55` }}
              >
                <span aria-hidden>{s.emoji}</span>
                {t}
                <span className="font-semibold text-foreground">{count}</span>
              </span>
            );
          })}
        </div>
      )}

      {isFetching && !data ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-border bg-card/40 p-6 text-sm text-muted-foreground">
          Za zvolené obdobie nemáme žiadne hlásenia.
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => {
            const s = styleForJav(r.typ_javu);
            return (
              <li
                key={r.id}
                className="flex items-start gap-3 rounded-lg border border-border bg-card/40 p-3"
              >
                <span
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm"
                  style={{ background: `${s.color}22`, border: `1px solid ${s.color}66` }}
                  aria-hidden
                >
                  {s.emoji}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    {r.typ_javu} — {r.lokalita}
                    {r.okres ? (
                      <span className="font-normal text-muted-foreground"> · okres {r.okres}</span>
                    ) : null}
                  </p>
                  {r.text_hlasenia ? (
                    <p className="mt-0.5 text-sm text-muted-foreground">{r.text_hlasenia}</p>
                  ) : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {fmt(r.created_at)} · {r.is_auto ? "SWS (automat)" : (r.author_name ?? "anonym")}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
