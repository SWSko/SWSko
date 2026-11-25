import { Suspense, useEffect, useMemo, useState } from "react";
import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Plus, Snowflake, Trash2 } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { deleteReport, listSnowReports } from "@/lib/reports.functions";
import { useIsStaff } from "@/hooks/useIsStaff";
import { Button } from "@/components/ui/button";
import { refreshReports } from "@/lib/reports-refresh";
import { toast } from "sonner";
import { isSnowReportActive, parseSnowText, SNOW_STOPS, SNOW_WINDOW_HOURS, snowColor } from "@/lib/snow";
import type { SnowPoint } from "@/components/SnowMap";
import SnowForm from "@/components/SnowForm";
import SnowImageExport from "@/components/SnowImageExport";
import ShareButtons from "@/components/ShareButtons";
import { usePageView } from "@/components/ViewCounter";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const SnowMap = lazyRetry(() => import("@/components/SnowMap"));

export const Route = createFileRoute("/snehova-pokryvka")({
  ssr: false,
  // ?nahlasit=1 (tlačidlo na úvode) rovno otvorí formulár
  validateSearch: (search: Record<string, unknown>) => ({
    nahlasit: search["nahlasit"] === true || search["nahlasit"] === "1" || search["nahlasit"] === "true" ? true : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Snehová pokrývka na Slovensku — hlásenia ľudí | SWS" },
      {
        name: "description",
        content: "Koľko snehu je práve teraz vo vašom okolí? Mapa výšky snehovej pokrývky z hlásení ľudí z celého Slovenska.",
      },
      { property: "og:title", content: "Snehová pokrývka na Slovensku — SWS" },
      { property: "og:description", content: "Aktuálna výška snehovej pokrývky z hlásení ľudí na Slovensku." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:url", content: "https://swsko.sk/snehova-pokryvka" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/snehova-pokryvka" }],
  }),
  component: SnowPage,
});

const ago = (iso: string) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 60) return `pred ${min} min`;
  return `pred ${Math.round(min / 60)} h`;
};

function SnowPage() {
  usePageView("page", "snehova-pokryvka");
  const fetchSnow = useServerFn(listSnowReports);
  const removeReport = useServerFn(deleteReport);
  const { isStaff } = useIsStaff();
  const qc = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<SnowPoint | null>(null);
  const [deleting, setDeleting] = useState(false);
  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await removeReport({ data: { id: deleteTarget.id } });
      setDeleteTarget(null);
      await refreshReports(qc);
      toast.success("Hlásenie snehovej pokrývky bolo vymazané.");
    } catch {
      toast.error("Hlásenie sa nepodarilo vymazať. Skús to znova.");
    } finally {
      setDeleting(false);
    }
  };
  const search = Route.useSearch();
  const [formOpen, setFormOpen] = useState(!!search.nahlasit);
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["snow-reports"],
    queryFn: () => fetchSnow({ data: { country: "SK" } }),
    refetchInterval: 5 * 60_000,
  });

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const nextExpiry = Math.min(...data
      .map((r) => Date.parse(r.created_at) + SNOW_WINDOW_HOURS * 3_600_000)
      .filter((expiry) => Number.isFinite(expiry) && expiry > now));
    if (!Number.isFinite(nextExpiry)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(1, nextExpiry - Date.now()));
    return () => window.clearTimeout(timer);
  }, [data, now]);

  const points = useMemo<SnowPoint[]>(
    () =>
      data
        .filter((r) => isSnowReportActive(r.created_at, now))
        .map((r) => {
          const { depth, note } = parseSnowText(r.text_hlasenia);
          if (depth == null || r.lat == null || r.lon == null) return null;
          return { id: r.id, lat: Number(r.lat), lon: Number(r.lon), depth, lokalita: r.lokalita, okres: r.okres, created_at: r.created_at, note };
        })
        .filter((p): p is SnowPoint => !!p),
    [data, now],
  );

  const top = [...points].sort((a, b) => b.depth - a.depth).slice(0, 5);
  const byOkres = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const p of points) if (p.okres) m.set(p.okres, [...(m.get(p.okres) ?? []), p.depth]);
    return [...m.entries()]
      .map(([okres, d]) => ({ okres, max: Math.max(...d), avg: Math.round(d.reduce((a, b) => a + b, 0) / d.length), n: d.length }))
      .sort((a, b) => b.max - a.max);
  }, [points]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
            <Snowflake className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Snehová pokrývka</h1>
            <p className="text-sm text-muted-foreground">
              Výška snehu v cm z hlásení ľudí za posledných {SNOW_WINDOW_HOURS} hodín.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <SnowImageExport points={points} />
          <ShareButtons url="https://swsko.sk/snehova-pokryvka" title="Snehová pokrývka na Slovensku — SWS" variant="compact" />
        </div>
      </header>

      <div className="mb-4 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-border bg-card/50 p-3">
          <div className="text-xs text-muted-foreground">Hlásení</div>
          <div className="text-2xl font-bold">{points.length}</div>
        </div>
        <div className="rounded-xl border border-border bg-card/50 p-3">
          <div className="text-xs text-muted-foreground">Najviac snehu</div>
          <div className="text-2xl font-bold">{top[0] ? `${top[0].depth} cm` : "–"}</div>
          <div className="truncate text-xs text-muted-foreground">{top[0]?.lokalita ?? ""}</div>
        </div>
        <div className="rounded-xl border border-border bg-card/50 p-3">
          <div className="text-xs text-muted-foreground">Okresov so snehom</div>
          <div className="text-2xl font-bold">{byOkres.filter((o) => o.max > 0).length}</div>
        </div>
      </div>

      <ClientOnly fallback={<div className="aspect-[2/1] rounded-xl border border-border bg-card/40" />}>
        <Suspense fallback={<div className="flex aspect-[2/1] items-center justify-center rounded-xl border border-border"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
          <SnowMap points={points} />
        </Suspense>
      </ClientOnly>

      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-label="Legenda">
        {SNOW_STOPS.slice(1).map(([v, c], i, arr) => (
          <li key={v} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ background: c }} />
            {arr[i + 1] ? `${v}–${arr[i + 1]?.[0]} cm` : `nad ${v} cm`}
          </li>
        ))}
      </ul>

      {isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">Načítavam hlásenia…</p>
      ) : isError ? (
        <p className="mt-6 text-sm text-muted-foreground">Hlásenia sa nepodarilo načítať.</p>
      ) : !points.length ? (
        <p className="mt-6 rounded-xl border border-border bg-card/40 p-4 text-sm">
          Zatiaľ nikto nenahlásil výšku snehu. Buď prvý — zmeraj sneh u seba a pošli hlásenie.
        </p>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <section>
            <h2 className="mb-2 text-lg font-semibold">Najnovšie hlásenia</h2>
            <ul className="divide-y divide-border rounded-xl border border-border bg-card/40">
              {(isStaff ? points : points.slice(0, 12)).map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="font-medium">{p.lokalita}</div>
                    <div className="text-xs text-muted-foreground">
                      {p.okres ? `okres ${p.okres} · ` : ""}
                      {ago(p.created_at)}
                    </div>
                    {p.note ? <div className="mt-0.5 text-xs text-muted-foreground">{p.note}</div> : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                  <span className="shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold text-white" style={{ background: snowColor(p.depth) }}>
                    {p.depth} cm
                  </span>
                  {isStaff && (
                    <Button variant="ghost" size="icon" className="text-destructive" title="Vymazať hlásenie" aria-label={`Vymazať hlásenie: ${p.lokalita}`} onClick={() => setDeleteTarget(p)}>
                      <Trash2 />
                    </Button>
                  )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="mb-2 text-lg font-semibold">Podľa okresov</h2>
            <div className="overflow-x-auto rounded-xl border border-border bg-card/40">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2">Okres</th>
                    <th className="px-2 py-2">Max</th>
                    <th className="px-2 py-2">Priemer</th>
                    <th className="px-4 py-2">Hlásení</th>
                  </tr>
                </thead>
                <tbody>
                  {byOkres.map((o) => (
                    <tr key={o.okres} className="border-t border-border">
                      <td className="px-4 py-2">{o.okres}</td>
                      <td className="px-2 py-2 font-semibold">{o.max} cm</td>
                      <td className="px-2 py-2">{o.avg} cm</td>
                      <td className="px-4 py-2">{o.n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <button
        type="button"
        onClick={() => setFormOpen(true)}
        className="fixed bottom-20 sm:bottom-6 left-1/2 z-40 -translate-x-1/2 inline-flex h-14 items-center gap-2 rounded-full bg-gradient-primary px-5 font-semibold text-primary-foreground shadow-glow sm:left-auto sm:right-6 sm:translate-x-0"
      >
        <Plus className="h-5 w-5" /> Nahlásiť sneh
      </button>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }}>
        <DialogContent className="sm:max-w-md" onEscapeKeyDown={(e) => { if (deleting) e.preventDefault(); }} onPointerDownOutside={(e) => { if (deleting) e.preventDefault(); }}>
          <DialogHeader>
            <DialogTitle>Vymazať hlásenie snehovej pokrývky?</DialogTitle>
            <DialogDescription>
              {deleteTarget?.lokalita} — {deleteTarget?.depth} cm. Hlásenie sa odstráni z mapy aj prehľadov.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>Zrušiť</Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void handleDelete()}>
              {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />} Vymazať
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Koľko snehu je u teba?</DialogTitle>
            <DialogDescription>Hlásiť môže ktokoľvek. Výška sa zobrazí na mape 24 hodín.</DialogDescription>
          </DialogHeader>
          <SnowForm onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
