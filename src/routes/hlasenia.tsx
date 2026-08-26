import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, useQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import {
  listReports,
  listReportsByOkres,
  listReportsHistory,
  createReport,
  deleteReport,
  type Report,
} from "@/lib/reports.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { MapPin, Loader2, Send, Plus, RefreshCw, Trash2 } from "lucide-react";
import ObecAutocomplete from "@/components/ObecAutocomplete";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useIsStaff } from "@/hooks/useIsStaff";
import { JAV_STYLE, JAV_TYPES, styleForJav } from "@/lib/jav-style";
import { Filter } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { usePageView } from "@/components/ViewCounter";
import MapTabs from "@/components/MapTabs";
import MapTimeline from "@/components/MapTimeline";
import ShareButtons from "@/components/ShareButtons";
import { useLocation } from "@tanstack/react-router";

const ReportsMap = lazyRetry(() => import("@/components/ReportsMap"));
const ReportsImageExport = lazyRetry(() => import("@/components/ReportsImageExport"));

const reportsQuery = (fetcher: () => Promise<Report[]>) =>
  queryOptions({ queryKey: ["reports", "list"], queryFn: fetcher });

const okresCountsQuery = (fetcher: () => Promise<Record<string, number>>) =>
  queryOptions({ queryKey: ["reports", "okres-counts"], queryFn: fetcher });

/** Časová os: 6 hodín po 10 minútach, posledný krok = teraz. */
const TIMELINE_STEP_MS = 10 * 60 * 1000;
const TIMELINE_STEPS = 36;
const REPORT_WINDOW_MS = 45 * 60 * 1000;

export const Route = createFileRoute("/hlasenia")({
  ssr: false,
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(reportsQuery(() => listReports())),
      context.queryClient.ensureQueryData(okresCountsQuery(() => listReportsByOkres())),
    ]);
  },
  head: () => ({
    meta: [
      { property: "og:url", content: "https://swsko.sk/hlasenia" },
      { title: "Hlásenia počasia | Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Komunitné hlásenia extrémneho počasia zo Slovenska — mapa okresov s aktuálnymi hláseniami.",
      },
      { property: "og:title", content: "Hlásenia počasia — SWS" },
      {
        property: "og:description",
        content: "Mapa okresov s aktuálnymi hláseniami extrémneho počasia zo Slovenska.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/hlasenia" }],
  }),
  component: ReportsPage,
  errorComponent: () => (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
      Hlásenia sa nepodarilo načítať.
    </div>
  ),
  notFoundComponent: () => null,
});

function MapFallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function ReportsPage() {
  usePageView("page", "hlasenia");
  const location = useLocation();
  const shareUrl = `https://swsko.sk${location.pathname}`;
  const listFn = useServerFn(listReports);
  const countsFn = useServerFn(listReportsByOkres);
  const qcTop = useQueryClient();
  const {
    data: reports,
    dataUpdatedAt,
    isFetching,
  } = useSuspenseQuery({
    ...reportsQuery(() => listFn()),
    refetchInterval: 5 * 60_000,
    staleTime: 5 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  const { data: okresCounts } = useSuspenseQuery({
    ...okresCountsQuery(() => countsFn()),
    refetchInterval: 5 * 60_000,
    staleTime: 5 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const [activeTypes, setActiveTypes] = useState<Set<string>>(new Set());
  const [activeOkres, setActiveOkres] = useState<string>("");
  const [formOpen, setFormOpen] = useState(false);

  // Skratka z domovskej obrazovky (PWA): /hlasenia?nove=1 rovno otvorí formulár
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("nove") === "1") {
      setFormOpen(true);
    }
  }, []);

  // --- časová os -------------------------------------------------------
  const historyFn = useServerFn(listReportsHistory);
  const [frameIndex, setFrameIndex] = useState(TIMELINE_STEPS - 1);
  const isLive = frameIndex >= TIMELINE_STEPS - 1;
  const [anchor, setAnchor] = useState(() => Date.now());
  useEffect(() => {
    if (!isLive) return;
    const t = window.setInterval(() => setAnchor(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, [isLive]);
  const frames = useMemo(() => {
    const end = Math.floor(anchor / 60_000) * 60_000;
    return Array.from(
      { length: TIMELINE_STEPS },
      (_, i) => end - (TIMELINE_STEPS - 1 - i) * TIMELINE_STEP_MS,
    );
  }, [anchor]);
  const { data: history, isFetching: historyLoading } = useQuery({
    queryKey: ["reports", "history"],
    queryFn: () => historyFn(),
    enabled: !isLive,
    staleTime: 5 * 60_000,
  });
  const atTime = frames[Math.min(frameIndex, frames.length - 1)];
  const baseReports = useMemo(() => {
    if (isLive) return reports;
    const list = history ?? [];
    return list.filter((r) => {
      const t = new Date(r.created_at).getTime();
      return t <= atTime && t >= atTime - REPORT_WINDOW_MS;
    });
  }, [isLive, reports, history, atTime]);

  const filtered = useMemo(() => {
    return baseReports.filter(
      (r) =>
        (activeTypes.size === 0 || activeTypes.has(r.typ_javu)) &&
        (activeOkres === "" || r.okres === activeOkres),
    );
  }, [baseReports, activeTypes, activeOkres]);
  const okresOptions = useMemo(
    () =>
      [...new Set(baseReports.map((r) => r.okres).filter((o): o is string => !!o))].sort((a, b) =>
        a.localeCompare(b, "sk"),
      ),
    [baseReports],
  );
  const filteredCounts = useMemo(() => {
    if (activeTypes.size === 0 && activeOkres === "" && isLive) return okresCounts;
    const m: Record<string, number> = {};
    for (const r of filtered) {
      if (!r.okres) continue;
      m[r.okres] = (m[r.okres] ?? 0) + 1;
    }
    return m;
  }, [filtered, okresCounts, activeTypes, activeOkres, isLive]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs />
      <header className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <MapPin className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hlásenia počasia</h1>
          <p className="text-sm text-muted-foreground">
            Mapa okresov Slovenska s aktuálnymi hláseniami od komunity.
          </p>
        </div>
        <div className="ml-auto flex shrink-0 flex-col items-end gap-1">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isFetching}
              onClick={() => {
                void qcTop.invalidateQueries({ queryKey: ["reports"] });
              }}
            >
              {isFetching ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Obnoviť
            </Button>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Aktualizované{" "}
            {new Date(dataUpdatedAt).toLocaleTimeString("sk-SK", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
      </header>

      <div className="mb-4 flex justify-center sm:hidden">
        <Button
          onClick={() => setFormOpen(true)}
          className="gap-2 rounded-full bg-gradient-primary text-primary-foreground shadow-glow"
        >
          <Plus className="h-4 w-4" />
          Pridať hlásenie
        </Button>
      </div>

      <ClientOnly fallback={<MapFallback />}>

        <Suspense fallback={<MapFallback />}>
          <ReportsMap reports={filtered} okresCounts={filteredCounts} />
        </Suspense>
      </ClientOnly>

      <ClientOnly fallback={null}>
        <MapTimeline
          frames={frames}
          index={frameIndex}
          onIndex={setFrameIndex}
          loading={historyLoading}
        />
      </ClientOnly>

      <div className="mt-3 flex justify-center">
        <ClientOnly fallback={null}>
          <Suspense fallback={null}>
            <ReportsImageExport reports={filtered} />
          </Suspense>
        </ClientOnly>
      </div>

      <div className="mt-8">
        <RecentList
          reports={filtered}
          activeTypes={activeTypes}
          activeOkres={activeOkres}
          okresOptions={okresOptions}
          onOkres={setActiveOkres}
          onToggleType={(t) =>
            setActiveTypes((prev) => {
              const next = new Set(prev);
              if (next.has(t)) next.delete(t);
              else next.add(t);
              return next;
            })
          }
          onClear={() => {
            setActiveTypes(new Set());
            setActiveOkres("");
          }}
        />
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        Hlásenia od komunity aj automatické hlásenia (búrky, vietor, teploty) sú na mape viditeľné
        45 minút od vzniku. Údaje majú orientačný charakter.
      </p>

      <ShareButtons
        url={shareUrl}
        title="Hlásenia počasia — Severe Weather Slovakia"
        variant="compact"
        className="mt-4 justify-start"
      />

      <button
        type="button"
        onClick={() => setFormOpen(true)}
        aria-label="Pridať hlásenie"
        className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition hover:scale-105 active:scale-95 sm:left-auto sm:right-6 sm:translate-x-0 sm:h-16 sm:w-16"
      >
        <Plus className="h-7 w-7" />
      </button>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Pridať hlásenie</DialogTitle>
            <DialogDescription>
              Hlásiť môže ktokoľvek. Ak nie si prihlásený, uveď svoje meno.
            </DialogDescription>
          </DialogHeader>
          <ReportForm onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReportForm({ onSuccess }: { onSuccess?: () => void }) {
  const qc = useQueryClient();
  const createFn = useServerFn(createReport);
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const { user, isAuthed } = useCurrentUser();
  const defaultName = user?.displayName || user?.username || "";
  const [form, setForm] = useState({
    typ_javu: JAV_TYPES[0],
    lokalita: "",
    okres: "",
    text_hlasenia: "",
    author_name: "",
    lat: null as number | null,
    lon: null as number | null,
  });

  useEffect(() => {
    if (!defaultName) return;
    setForm((f) => (f.author_name ? f : { ...f, author_name: defaultName }));
  }, [defaultName]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    if (form.lokalita.trim().length < 2) {
      toast.error("Zadaj lokalitu (aspoň 2 znaky).");
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    try {
      // Author identity is derived server-side from the bearer token.
      // Anonymous submissions are stored without a name; signed-in users
      // may optionally provide a display name (validated server-side).
      const submittedName = form.author_name.trim();
      if (isAuthed && submittedName && submittedName.length < 2) {
        toast.error("Meno musí mať aspoň 2 znaky (alebo ho nechaj prázdne).");
        isSubmittingRef.current = false;
        setSubmitting(false);
        return;
      }
      if (form.lat == null || form.lon == null || !form.okres) {
        toast.error("Vyber obec zo zoznamu (kliknutím na návrh).");
        isSubmittingRef.current = false;
        setSubmitting(false);
        return;
      }

      await createFn({
        data: {
          typ_javu: form.typ_javu,
          lokalita: form.lokalita.trim(),
          okres: form.okres.trim() || null,
          text_hlasenia: form.text_hlasenia.trim() || null,
          author_name: isAuthed && submittedName ? submittedName : null,
          lat: form.lat,
          lon: form.lon,
        },
      });
      toast.success("Hlásenie bolo pridané", {
        description: "Mapa aj zoznam posledných hlásení boli obnovené.",
      });
      setForm({
        typ_javu: JAV_TYPES[0],
        lokalita: "",
        okres: "",
        text_hlasenia: "",
        author_name: defaultName,
        lat: null,
        lon: null,
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["reports", "list"] }),
        qc.invalidateQueries({ queryKey: ["reports", "okres-counts"] }),
      ]);
      onSuccess?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nepodarilo sa uložiť hlásenie.");
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} aria-busy={submitting} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="typ">Typ javu</Label>
          <select
            id="typ"
            disabled={submitting}
            className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            value={form.typ_javu}
            onChange={(e) => setForm({ ...form, typ_javu: e.target.value })}
          >
            {JAV_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="lokalita">Lokalita *</Label>
          <ObecAutocomplete
            id="lokalita"
            value={form.lokalita}
            onChange={(v) => setForm({ ...form, lokalita: v })}
            onSelect={(o) =>
              setForm((f) => ({ ...f, lokalita: o.n, okres: o.o, lat: o.lat, lon: o.lon }))
            }
            placeholder="Začni písať obec/mesto…"
            required
            disabled={submitting}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Vyber obec zo zoznamu — okres sa doplní automaticky.
          </p>
        </div>
        <div>
          <Label htmlFor="okres">Okres</Label>
          <Input
            id="okres"
            value={form.okres}
            disabled={submitting}
            onChange={(e) => setForm({ ...form, okres: e.target.value })}
            placeholder="napr. Košice I"
            maxLength={80}
            readOnly
          />
        </div>
        <div>
          <Label htmlFor="meno">Tvoje meno</Label>
          <Input
            id="meno"
            value={form.author_name}
            disabled={submitting || !isAuthed}
            onChange={(e) => setForm({ ...form, author_name: e.target.value })}
            placeholder={isAuthed ? "napr. Peter (nepovinné)" : "Iba pre prihlásených"}
            maxLength={60}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {isAuthed
              ? "Nepovinné — ak necháš prázdne, použije sa tvoj profil."
              : "Anonymné hlásenie. Ak sa chceš podpísať, prihlás sa."}
          </p>
        </div>
      </div>
      <div>
        <Label htmlFor="text">Popis</Label>
        <Textarea
          id="text"
          value={form.text_hlasenia}
          disabled={submitting}
          onChange={(e) => setForm({ ...form, text_hlasenia: e.target.value })}
          rows={4}
          maxLength={2000}
          placeholder="Krátky popis pozorovania..."
        />
      </div>
      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Ukladám...
          </>
        ) : (
          <>
            <Send className="mr-2 h-4 w-4" />
            Odoslať hlásenie
          </>
        )}
      </Button>
    </form>
  );
}

function RecentList({
  reports,
  activeTypes,
  activeOkres,
  okresOptions,
  onOkres,
  onToggleType,
  onClear,
}: {
  reports: Report[];
  activeTypes: Set<string>;
  activeOkres: string;
  okresOptions: string[];
  onOkres: (o: string) => void;
  onToggleType: (t: string) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { isStaff } = useIsStaff();
  const qc = useQueryClient();
  const removeFn = useServerFn(deleteReport);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Naozaj zmazať toto hlásenie?")) return;
    setDeletingId(id);
    try {
      await removeFn({ data: { id } });
      await qc.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Hlásenie bolo zmazané.");
    } catch {
      toast.error("Hlásenie sa nepodarilo zmazať.");
    } finally {
      setDeletingId(null);
    }
  };
  return (
    <div className="rounded-xl border border-border bg-card/60 p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Posledné hlásenia</h2>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>
          <Filter className="mr-2 h-4 w-4" />
          {open ? "Skryť filtre" : "Zobraziť filtre"}
          {(activeTypes.size > 0 || activeOkres !== "") && (
            <span className="ml-2 rounded-full bg-primary/20 px-2 text-xs text-primary">
              {activeTypes.size + (activeOkres === "" ? 0 : 1)}
            </span>
          )}
        </Button>
      </div>
      {open && (
        <div className="mb-4 rounded-lg border border-border/60 bg-background/40 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Filtruj podľa typu javu</span>
            {(activeTypes.size > 0 || activeOkres !== "") && (
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={onClear}
              >
                Zrušiť
              </button>
            )}
          </div>
          <div className="mb-3">
            <select
              value={activeOkres}
              onChange={(e) => onOkres(e.target.value)}
              aria-label="Filtruj podľa okresu"
              className="w-full rounded-md border border-border bg-background/60 px-2.5 py-1.5 text-xs text-foreground sm:w-64"
            >
              <option value="">Všetky okresy</option>
              {okresOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {JAV_TYPES.map((t) => {
              const s = JAV_STYLE[t];
              const on = activeTypes.has(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => onToggleType(t)}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition"
                  style={{
                    borderColor: on ? s.color : "hsl(var(--border))",
                    background: on ? `${s.color}22` : "transparent",
                    color: on ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                  }}
                >
                  <span
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px]"
                    style={{ background: s.color }}
                  >
                    {s.emoji}
                  </span>
                  {t}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">Zatiaľ neboli pridané žiadne hlásenia.</p>
      ) : (
        <ul className="max-h-[600px] space-y-3 overflow-y-auto pr-1">
          {reports.slice(0, 30).map((r) => {
            const s = styleForJav(r.typ_javu);
            return (
              <li
                key={r.id}
                className="rounded-lg border border-border/60 bg-background/50 p-3 text-sm"
                style={{ borderLeft: `4px solid ${s.color}` }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong
                    className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold"
                    style={{ background: `${s.color}22`, color: s.color }}
                  >
                    <span>{s.emoji}</span>
                    {r.typ_javu}
                  </strong>
                  <time className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString("sk-SK", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </time>
                </div>
                <div className="mt-1 text-foreground/90">
                  {r.lokalita}
                  {r.okres ? ` · ${r.okres}` : ""}
                </div>
                {r.text_hlasenia && <p className="mt-1 text-muted-foreground">{r.text_hlasenia}</p>}
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>— {r.author_name ?? "Anonym"}</span>
                  {isStaff && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={deletingId === r.id}
                      onClick={() => void handleDelete(r.id)}
                    >
                      {deletingId === r.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span className="ml-1">Zmazať</span>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
