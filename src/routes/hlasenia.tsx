import { REPORT_FAB_CLASS } from "@/components/layout/ReportFab";
import { useT } from "@/i18n";
import ReportStillValid from "@/components/ReportStillValid";
import ReportVotes from "@/components/ReportVotes";
import { createFileRoute, ClientOnly, useMatch } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, useQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { Suspense, useEffect, useMemo, useState } from "react";
import { lazyRetry } from "@/lib/lazy-retry";
import {
  listReports,
  listReportsByOkres,
  listReportsHistory,
  deleteReport,
  type Report,
} from "@/lib/reports.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { MapPin, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useIsStaff } from "@/hooks/useIsStaff";
import { javLabel } from "@/lib/jav-i18n";
import { reportActiveAt } from "@/lib/report-validity";
import { periodText, reportsInPeriod, type ReportPeriod } from "@/lib/report-period";
import { ReportsPeriodToggle } from "@/components/ReportsPeriodToggle";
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
import MapPageLayout from "@/components/MapPageLayout";
import ReportForm from "@/components/ReportForm";
import MapTimeline from "@/components/MapTimeline";
import ReportsLoadNotice from "@/components/ReportsLoadNotice";

const ReportsMap = lazyRetry(() => import("@/components/ReportsMap"));
const ReportsImageExport = lazyRetry(() => import("@/components/ReportsImageExport"));
import {
  initialReportsView,
  rememberReportsView,
  ReportsViewToggle,
  type ReportsView,
} from "@/components/ReportsViewToggle";
const ReportPhotoGallery = lazyRetry(() => import("@/components/ReportPhotoGallery"));
const SnowCoverView = lazyRetry(() => import("@/components/SnowCoverView"));

const reportsQuery = (fetcher: () => Promise<Report[]>) =>
  queryOptions({ queryKey: ["reports", "list"], queryFn: fetcher });

const okresCountsQuery = (fetcher: () => Promise<Record<string, number>>) =>
  queryOptions({ queryKey: ["reports", "okres-counts"], queryFn: fetcher });

/** Časová os: 6 hodín po 10 minútach, posledný krok = teraz. */
const TIMELINE_STEP_MS = 10 * 60 * 1000;
const TIMELINE_STEPS = 36;

export const Route = createFileRoute("/hlasenia")({
  // Dáta sa načítajú už na serveri (text hlásení pre vyhľadávače), mapa sa kreslí až v prehliadači.
  ssr: "data-only",
  loader: async ({ context }) => {
    try {
      const [reports] = await Promise.all([
        context.queryClient.ensureQueryData(reportsQuery(() => listReports())),
        context.queryClient.ensureQueryData(okresCountsQuery(() => listReportsByOkres())),
      ]);
      return { seoReports: reports.slice(0, 30) };
    } catch (e) {
      // na serveri radšej prázdny zoznam ako chybová stránka; v prehliadači sa chyba ukáže
      if (typeof window !== "undefined") throw e;
      return { seoReports: [] as Report[] };
    }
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
  // Stránka sa vykresľuje až v prehliadači (mapa); server pošle aspoň nadpis a popis pre vyhľadávače.
  pendingComponent: ReportsSeoFallback,
  errorComponent: ReportsError,
  notFoundComponent: () => null,
});

const seoTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

function ReportsSeoFallback() {
  const t = useT();
  const match = useMatch({ from: "/hlasenia", shouldThrow: false });
  const reports = match?.loaderData?.seoReports ?? [];
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Hlásenia počasia</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
        Mapa okresov Slovenska s aktuálnymi hláseniami počasia od komunity: búrky, krupobitie, silný
        vietor, prívalový dážď, záplavy, sneženie, poľadovica, hmla či tornádo. Hlásenia sú na mape
        viditeľné 45 minút, doplnené o automatické hlásenia z meteostaníc a fotky od ľudí. Nahlásiť
        počasie vo svojom okolí môže ktokoľvek.
      </p>
      <h2 className="mt-6 text-lg font-semibold">Hlásenia za posledných 45 minút</h2>
      {reports.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Momentálne nie sú žiadne hlásenia.</p>
      ) : (
        <ul className="mt-2 space-y-1 text-sm">
          {reports.map((r) => (
            <li key={r.id}>
              <strong>{javLabel(r.typ_javu, t)}</strong> – {r.lokalita}
              {r.okres ? ` (okres ${r.okres})` : ""}, {seoTime(r.created_at)}
              {r.text_hlasenia ? `: ${r.text_hlasenia}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReportsError() {
  const t = useT();
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
      {t("map.page.reports.loadError")}
    </div>
  );
}

function MapFallback() {
  return (
    <div className="flex aspect-[2/1] w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function ReportsPage() {
  const t = useT();
  usePageView("page", "hlasenia");
  const listFn = useServerFn(listReports);
  const countsFn = useServerFn(listReportsByOkres);
  const qcTop = useQueryClient();
  const {
    data: reports,
    dataUpdatedAt,
    isFetching,
    isError,
  } = useSuspenseQuery({
    ...reportsQuery(() => listFn()),
    refetchInterval: 5 * 60_000,
    staleTime: 5 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  const { data: okresCounts, isError: countsError } = useSuspenseQuery({
    ...okresCountsQuery(() => countsFn()),
    refetchInterval: 5 * 60_000,
    staleTime: 5 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const [activeTypes, setActiveTypes] = useState<Set<string>>(new Set());
  const [activeOkres, setActiveOkres] = useState<string>("");
  const [formOpen, setFormOpen] = useState(false);
  const [view, setView] = useState<ReportsView>("hlasenia");
  useEffect(() => setView(initialReportsView()), []);
  const changeView = (v: ReportsView) => {
    setView(v);
    rememberReportsView(v);
  };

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
  // 0 = aktuálne hlásenia (s časovou osou), inak všetky za posledných N hodín
  const [period, setPeriod] = useState<ReportPeriod>(0);
  const needsHistory = !isLive || period > 0;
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
  const {
    data: history,
    isFetching: historyLoading,
    isError: historyError,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ["reports", "history"],
    queryFn: () => historyFn(),
    enabled: needsHistory,
    staleTime: 5 * 60_000,
    refetchInterval: period > 0 ? 5 * 60_000 : false,
    refetchIntervalInBackground: false,
  });
  const atTime = frames[Math.min(frameIndex, frames.length - 1)];
  const baseReports = useMemo(() => {
    if (period > 0) return history ? reportsInPeriod(history, period, anchor) : reports;
    if (isLive) return reports;
    const list = history ?? [];
    return list.filter((r) => reportActiveAt(r, atTime));
  }, [isLive, reports, history, atTime, period, anchor]);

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
    if (activeTypes.size === 0 && activeOkres === "" && isLive && period === 0) return okresCounts;
    const m: Record<string, number> = {};
    for (const r of filtered) {
      if (!r.okres) continue;
      m[r.okres] = (m[r.okres] ?? 0) + 1;
    }
    return m;
  }, [filtered, okresCounts, activeTypes, activeOkres, isLive, period]);

  return (
    <>
      <MapPageLayout
        title={t("map.page.reports.title")}
        description={t("map.page.reports.intro")}
        icon={MapPin}
        tone="radar"
        raw
        actions={
          <>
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
              {t("common.refresh")}
            </Button>
            <span className="text-[11px] text-muted-foreground">
              {t("map.page.reports.updatedAt")}{" "}
              {new Date(dataUpdatedAt).toLocaleTimeString("sk-SK", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </>
        }
        details={<p>{t("map.page.reports.note")}</p>}
      >
        {isError || countsError || (needsHistory && historyError) ? (
          <ReportsLoadNotice
            error
            retry={() =>
              needsHistory ? refetchHistory() : qcTop.invalidateQueries({ queryKey: ["reports"] })
            }
            fetching={isFetching || historyLoading}
          />
        ) : null}

        <div className={`mb-4 flex justify-center sm:hidden ${view === "sneh" ? "hidden" : ""}`}>
          <Button
            onClick={() => setFormOpen(true)}
            className="gap-2 rounded-full bg-gradient-primary text-primary-foreground shadow-glow"
          >
            <Plus className="h-4 w-4" />
            {t("map.page.reports.addBtn")}
          </Button>
        </div>

        <ReportsViewToggle view={view} onChange={changeView} withSnow />

        {view === "sneh" ? (
          // snehová pokrývka – vlastná mapa, zoznam aj tlačidlo „Nahlásiť sneh“
          <ClientOnly fallback={<MapFallback />}>
            <Suspense fallback={<MapFallback />}>
              <SnowCoverView embedded />
            </Suspense>
          </ClientOnly>
        ) : view === "fotky" ? (
          <ClientOnly fallback={null}>
            <Suspense fallback={null}>
              <ReportPhotoGallery country="SK" />
            </Suspense>
          </ClientOnly>
        ) : (
          <>
            <ReportsPeriodToggle
              period={period}
              onChange={(p) => {
                setPeriod(p);
                setFrameIndex(TIMELINE_STEPS - 1);
                setAnchor(Date.now());
              }}
              loading={period > 0 && historyLoading}
            />
            <ClientOnly fallback={<MapFallback />}>
              <Suspense fallback={<MapFallback />}>
                <ReportsMap reports={filtered} okresCounts={filteredCounts} period={period} />
              </Suspense>
            </ClientOnly>

            {period === 0 && (
              <ClientOnly fallback={null}>
                <MapTimeline
                  frames={frames}
                  index={frameIndex}
                  onIndex={setFrameIndex}
                  loading={historyLoading}
                />
              </ClientOnly>
            )}

            <div className="mt-3 flex justify-center">
              <ClientOnly fallback={null}>
                <Suspense fallback={null}>
                  <ReportsImageExport reports={filtered} period={period} />
                </Suspense>
              </ClientOnly>
            </div>

            <div className="mt-8">
              {!(isError || countsError || (needsHistory && historyError)) ? (
                <RecentList
                  key={period}
                  reports={filtered}
                  period={period}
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
              ) : null}
            </div>
          </>
        )}
      </MapPageLayout>

      {view === "sneh" ? null : (
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          aria-label={t("home.cta.addReport")}
          className={REPORT_FAB_CLASS}
        >
          <Plus className="h-6 w-6 sm:h-5 sm:w-5" aria-hidden />
          <span className="hidden sm:inline">{t("home.cta.addReport")}</span>
        </button>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("map.page.reports.addBtn")}</DialogTitle>
            <DialogDescription>{t("map.page.reports.formDesc")}</DialogDescription>
          </DialogHeader>
          <ReportForm onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Koľko hlásení zoznam ukáže naraz. */
const LIST_STEP = 30;

function RecentList({
  reports,
  period,
  activeTypes,
  activeOkres,
  okresOptions,
  onOkres,
  onToggleType,
  onClear,
}: {
  reports: Report[];
  period: ReportPeriod;
  activeTypes: Set<string>;
  activeOkres: string;
  okresOptions: string[];
  onOkres: (o: string) => void;
  onToggleType: (t: string) => void;
  onClear: () => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(LIST_STEP);
  const { isStaff } = useIsStaff();
  const qc = useQueryClient();
  const removeFn = useServerFn(deleteReport);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (!window.confirm(t("report.list.confirmDelete"))) return;
    setDeletingId(id);
    try {
      await removeFn({ data: { id } });
      await qc.invalidateQueries({ queryKey: ["reports"] });
      toast.success(t("report.list.deleted"));
    } catch {
      toast.error(t("report.list.deleteFailed"));
    } finally {
      setDeletingId(null);
    }
  };
  return (
    <div className="rounded-xl border border-border bg-card/60 p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {period === 0
            ? t("report.list.title")
            : `Hlásenia ${periodText(period)} (${reports.length})`}
        </h2>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>
          <Filter className="mr-2 h-4 w-4" />
          {open ? t("map.page.reports.hideFilters") : t("map.page.reports.showFilters")}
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
            <span className="text-xs text-muted-foreground">
              {t("map.page.reports.filterByType")}
            </span>
            {(activeTypes.size > 0 || activeOkres !== "") && (
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={onClear}
              >
                {t("map.console.clear")}
              </button>
            )}
          </div>
          <div className="mb-3">
            <select
              value={activeOkres}
              onChange={(e) => onOkres(e.target.value)}
              aria-label={t("map.page.reports.filterByDistrict")}
              className="w-full rounded-md border border-border bg-background/60 px-2.5 py-1.5 text-xs text-foreground sm:w-64"
            >
              <option value="">{t("map.page.reports.allDistricts")}</option>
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
        <p className="text-sm text-muted-foreground">
          {period === 0 ? t("report.list.empty") : `Žiadne hlásenia ${periodText(period)}.`}
        </p>
      ) : (
        <ul className="max-h-[600px] space-y-3 overflow-y-auto pr-1">
          {reports.slice(0, limit).map((r) => {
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
                <ReportStillValid report={r} />
                <ReportVotes report={r} />
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>— {r.author_name ?? t("map.reports.anonymous")}</span>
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
          {reports.length > limit && (
            <li className="text-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLimit((n) => n + LIST_STEP)}
              >
                Zobraziť ďalšie ({reports.length - limit})
              </Button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
