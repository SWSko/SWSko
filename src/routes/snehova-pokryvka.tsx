import { Suspense, useEffect, useMemo, useState } from "react";
import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Mountain, Plus, Search, Snowflake, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { elevationKey, estimateSnowLine, fetchElevations } from "@/lib/snow-elevation";
import { lazyRetry } from "@/lib/lazy-retry";
import { deleteReport, listSnowReports } from "@/lib/reports.functions";
import { useIsStaff } from "@/hooks/useIsStaff";
import { Button } from "@/components/ui/button";
import { refreshReports } from "@/lib/reports-refresh";
import { toast } from "sonner";
import {
  plausibleSnowStations,
  isSnowReportActive,
  parseSnowText,
  SNOW_STOPS,
  SNOW_WINDOW_HOURS,
  snowColor,
} from "@/lib/snow";
import type { SnowPoint, StationSnow } from "@/components/SnowMap";
import { getSkObservations } from "@/lib/observations.functions";
import { selectSnowMapData, type SnowMapSource } from "@/lib/snow-map-source";
import { stationSnowImagePoints } from "@/lib/snow-image-common";
import SnowForm from "@/components/SnowForm";
import SnowImageExport from "@/components/SnowImageExport";
import ShareButtons from "@/components/ShareButtons";
import { usePageView } from "@/components/ViewCounter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const BANDS = [
  { label: "do 300 m", min: -Infinity, max: 300 },
  { label: "300–600 m", min: 300, max: 600 },
  { label: "600–900 m", min: 600, max: 900 },
  { label: "nad 900 m", min: 900, max: Infinity },
] as const;

const SnowMap = lazyRetry(() => import("@/components/SnowMap"));

export const Route = createFileRoute("/snehova-pokryvka")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Snehová pokrývka na Slovensku — SHMÚ a hlásenia ľudí | SWS" },
      {
        name: "description",
        content:
          "Mapa výšky snehovej pokrývky na Slovensku s výberom meraní SHMÚ alebo hlásení ľudí.",
      },
      { property: "og:title", content: "Snehová pokrývka na Slovensku — SWS" },
      {
        property: "og:description",
        content: "Aktuálna výška snehovej pokrývky na Slovensku z meraní SHMÚ alebo hlásení ľudí.",
      },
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
  const [formOpen, setFormOpen] = useState(false);
  const {
    data = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["snow-reports"],
    queryFn: () => fetchSnow({ data: { country: "SK" } }),
    refetchInterval: 5 * 60_000,
  });

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const nextExpiry = Math.min(
      ...data
        .map((r) => Date.parse(r.created_at) + SNOW_WINDOW_HOURS * 3_600_000)
        .filter((expiry) => Number.isFinite(expiry) && expiry > now),
    );
    if (!Number.isFinite(nextExpiry)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(1, nextExpiry - Date.now()));
    return () => window.clearTimeout(timer);
  }, [data, now]);

  const [hours, setHours] = useState<6 | 12 | 24>(24);

  // Merania výšky snehu z automatických staníc SHMÚ (ultrazvukový snímač).
  const fetchObs = useServerFn(getSkObservations);
  const [source, setSource] = useState<SnowMapSource>("people");
  const {
    data: obs,
    isLoading: stationsLoading,
    isError: stationsError,
  } = useQuery({
    queryKey: ["sk-observations", "snow"],
    queryFn: () => fetchObs(),
    refetchInterval: 10 * 60_000,
  });
  const stations = useMemo<StationSnow[]>(
    () =>
      (obs ?? [])
        .filter((r) => r.source === "SHMÚ" && r.snow != null && r.lat != null && r.lon != null)
        .map((r) => ({
          id: r.id,
          name: r.name,
          lat: r.lat as number,
          lon: r.lon as number,
          depth: r.snow as number,
          obsTime: r.obsTime,
        }))
        .sort((a, b) => b.depth - a.depth),
    [obs],
  );
  const stationsOk = useMemo(() => plausibleSnowStations(stations), [stations]);
  // Merania SHMÚ sa do obrázka prevádzajú na rovnaké body ako hlásenia ľudí.
  const stationPoints = useMemo(() => stationSnowImagePoints(stationsOk), [stationsOk]);
  const [filter, setFilter] = useState("");

  const allPoints = useMemo<SnowPoint[]>(
    () =>
      data
        .filter((r) => isSnowReportActive(r.created_at, now))
        .map((r): SnowPoint | null => {
          const { depth, note } = parseSnowText(r.text_hlasenia);
          if (depth == null || r.lat == null || r.lon == null) return null;
          return {
            id: r.id,
            lat: Number(r.lat),
            lon: Number(r.lon),
            depth,
            lokalita: r.lokalita,
            okres: r.okres,
            created_at: r.created_at,
            note,
            photo: r.obrazok_url,
          };
        })
        .filter((p): p is SnowPoint => !!p),
    [data, now],
  );

  const coordsKey = allPoints
    .map((p) => elevationKey(p.lat, p.lon))
    .sort()
    .join(";");
  const { data: elevations } = useQuery({
    queryKey: ["snow-elevations", coordsKey],
    queryFn: () => fetchElevations(allPoints),
    enabled: allPoints.length > 0,
    staleTime: Infinity,
    retry: 1,
  });

  const points = useMemo<SnowPoint[]>(
    () =>
      allPoints
        .filter((p) => now - Date.parse(p.created_at) <= hours * 3_600_000)
        .map((p) => ({ ...p, elevation: elevations?.[elevationKey(p.lat, p.lon)] ?? null })),
    [allPoints, elevations, hours, now],
  );
  const snowLine = useMemo(() => estimateSnowLine(points), [points]);
  const mapData = useMemo(
    () => selectSnowMapData(source, points, stationsOk),
    [source, points, stationsOk],
  );
  const q = filter.trim().toLocaleLowerCase("sk");
  const matches = (s: string | null) => !!s && s.toLocaleLowerCase("sk").includes(q);
  const listPoints = q ? points.filter((p) => matches(p.lokalita) || matches(p.okres)) : points;

  const top = [...points].sort((a, b) => b.depth - a.depth).slice(0, 5);
  const byOkres = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const p of points) if (p.okres) m.set(p.okres, [...(m.get(p.okres) ?? []), p.depth]);
    return [...m.entries()]
      .map(([okres, d]) => ({
        okres,
        max: Math.max(...d),
        avg: Math.round(d.reduce((a, b) => a + b, 0) / d.length),
        n: d.length,
      }))
      .sort((a, b) => b.max - a.max);
  }, [points]);
  const matrix = useMemo(() => {
    const m = new Map<string, SnowPoint[]>();
    for (const p of points) if (p.okres) m.set(p.okres, [...(m.get(p.okres) ?? []), p]);
    return [...m.entries()]
      .map(([okres, ps]) => ({
        okres,
        max: Math.max(...ps.map((p) => p.depth)),
        cells: BANDS.map((b) => {
          const d = ps
            .filter((p) => p.elevation != null && p.elevation >= b.min && p.elevation < b.max)
            .map((p) => p.depth);
          return d.length ? { max: Math.max(...d), n: d.length } : null;
        }),
      }))
      .sort((a, b) => b.max - a.max);
  }, [points]);
  const unknownElev = points.filter((p) => p.elevation == null).length;
  const photoPoints = listPoints.filter((p) => p.photo);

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
              {source === "people"
                ? `Výška snehu v cm z hlásení ľudí za posledných ${hours} hodín.`
                : "Aktuálne merania výšky snehu v cm zo staníc SHMÚ."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="hidden sm:inline-flex">
            <SnowImageExport
              points={source === "people" ? points : stationPoints}
              source={source}
            />
          </span>
          <ShareButtons
            url="https://swsko.sk/snehova-pokryvka"
            title="Snehová pokrývka na Slovensku — SWS"
            variant="compact"
          />
        </div>
      </header>

      <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Zdroj údajov snehu">
        <Button
          variant={source === "shmu" ? "default" : "outline"}
          aria-pressed={source === "shmu"}
          onClick={() => setSource("shmu")}
        >
          Údaje SHMÚ
        </Button>
        <Button
          variant={source === "people" ? "default" : "outline"}
          aria-pressed={source === "people"}
          onClick={() => setSource("people")}
        >
          Hlásenia ľudí
        </Button>
      </div>

      {source === "people" ? (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Obdobie">
            <span className="text-xs text-muted-foreground">Za posledných:</span>
            {([6, 12, 24] as const).map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={hours === h}
                onClick={() => setHours(h)}
                className={`min-h-9 rounded-full border px-3 text-sm ${hours === h ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card/40"}`}
              >
                {h} h
              </button>
            ))}
          </div>

          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
            <div className="rounded-xl border border-border bg-card/50 p-3">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Mountain className="h-3 w-3" /> Súvislý sneh
              </div>
              <div className="text-2xl font-bold">
                {snowLine != null ? `od ~${snowLine} m` : "–"}
              </div>
              <div className="text-xs text-muted-foreground">
                {snowLine != null ? "orientačne, n. m." : "málo hlásení"}
              </div>
            </div>
          </div>
        </>
      ) : null}
      <ClientOnly
        fallback={<div className="aspect-[2/1] rounded-xl border border-border bg-card/40" />}
      >
        <Suspense
          fallback={
            <div className="flex aspect-[2/1] items-center justify-center rounded-xl border border-border">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          }
        >
          <SnowMap points={mapData.points} stations={mapData.stations} />
        </Suspense>
      </ClientOnly>
      <div className="mt-3 flex justify-center sm:hidden">
        <SnowImageExport points={source === "people" ? points : stationPoints} source={source} />
      </div>

      {source === "shmu" && stationsLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">Načítavam merania SHMÚ…</p>
      ) : null}
      {source === "shmu" && stationsError ? (
        <p className="mt-4 text-sm text-muted-foreground">Merania SHMÚ sa nepodarilo načítať.</p>
      ) : null}
      {source === "shmu" && !stationsLoading && !stationsError && !stationsOk.length ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Momentálne nie sú dostupné použiteľné merania snehovej pokrývky SHMÚ.
        </p>
      ) : null}

      {source === "shmu" && stationsOk.length ? (
        <section className="mt-4">
          <h2 className="mb-2 text-lg font-semibold">Merania staníc SHMÚ ({stationsOk.length})</h2>
          <div className="flex flex-wrap gap-2">
            {stationsOk.slice(0, 12).map((st) => (
              <span
                key={st.id}
                className="inline-flex items-center gap-2 rounded-lg border border-dashed px-3 py-1.5 text-sm"
                style={{ borderColor: snowColor(st.depth) }}
              >
                {st.name}
                <strong>{Math.round(st.depth)} cm</strong>
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Zdroj: SHMÚ open data, automatické meteostanice (ultrazvukový snímač výšky snehu).
            Neukazujú sa hodnoty pod 1 cm, pri teplote nad 3 °C a výrazne vyššie než okolité stanice
            (chyba snímača).
          </p>
        </section>
      ) : null}

      <ul
        className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground"
        aria-label="Legenda"
      >
        {SNOW_STOPS.slice(1).map(([v, c], i, arr) => (
          <li key={v} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-3 rounded-sm" style={{ background: c }} />
            {arr[i + 1] ? `${v}–${arr[i + 1]?.[0]} cm` : `nad ${v} cm`}
          </li>
        ))}
      </ul>

      {source !== "people" ? null : isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">Načítavam hlásenia…</p>
      ) : isError ? (
        <p className="mt-6 text-sm text-muted-foreground">Hlásenia sa nepodarilo načítať.</p>
      ) : !points.length ? (
        <p className="mt-6 rounded-xl border border-border bg-card/40 p-4 text-sm">
          Zatiaľ nikto nenahlásil výšku snehu. Buď prvý — zmeraj sneh u seba a pošli hlásenie.
        </p>
      ) : (
        <>
          <div className="relative mt-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Hľadať obec alebo okres"
              aria-label="Hľadať obec alebo okres"
              className="pl-9"
            />
          </div>
          {q && !listPoints.length ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Pre „{filter}“ nie je žiadne hlásenie.
            </p>
          ) : null}
          <Tabs defaultValue="okresy" className="mt-4">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="okresy">Okresy a výška</TabsTrigger>
              <TabsTrigger value="hlasenia">Hlásenia ({listPoints.length})</TabsTrigger>
              <TabsTrigger value="foto">Fotky ({photoPoints.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="okresy">
              <div className="overflow-x-auto rounded-xl border border-border bg-card/40">
                <table className="w-full text-xs sm:min-w-[560px] sm:text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="px-2 py-2 sm:px-3">Okres</th>
                      {BANDS.map((b) => (
                        <th key={b.label} className="px-0.5 py-2 text-center sm:px-2">
                          <span className="sm:hidden">
                            {b.label.replace(" m", "").replace("do ", "<").replace("nad ", ">")}
                          </span>
                          <span className="hidden sm:inline">{b.label}</span>
                        </th>
                      ))}
                      <th className="px-1 py-2 text-center sm:px-3">Max</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matrix
                      .filter((o) => !q || matches(o.okres))
                      .map((o) => (
                        <tr key={o.okres} className="border-t border-border">
                          <td className="max-w-[6.5rem] truncate px-2 py-2 font-medium sm:max-w-none sm:px-3">
                            {o.okres}
                          </td>
                          {o.cells.map((c, i) => (
                            <td key={i} className="px-0.5 py-1 text-center sm:px-1">
                              {c ? (
                                <span
                                  title={`${c.n} ${c.n === 1 ? "hlásenie" : "hlásení"}`}
                                  className="inline-block min-w-8 rounded-md px-1 py-0.5 sm:min-w-12 sm:px-2 sm:py-1 font-semibold text-white"
                                  style={{ background: snowColor(c.max) }}
                                >
                                  {c.max}
                                  <span className="hidden sm:inline"> cm</span>
                                  <span className="block text-[10px] font-normal opacity-80">
                                    {c.n}×
                                  </span>
                                </span>
                              ) : (
                                <span className="text-muted-foreground">–</span>
                              )}
                            </td>
                          ))}
                          <td className="whitespace-nowrap px-1 py-2 text-center font-bold sm:px-3">
                            {o.max} cm
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              {unknownElev > 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  {unknownElev} hlásení zatiaľ bez nadmorskej výšky ráta len do stĺpca Max.
                </p>
              ) : null}
            </TabsContent>
            <TabsContent value="hlasenia">
              <ul className="divide-y divide-border rounded-xl border border-border bg-card/40">
                {listPoints.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="font-medium">{p.lokalita}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.okres ? `okres ${p.okres} · ` : ""}
                        {p.elevation != null ? `${p.elevation} m n. m. · ` : ""}
                        {ago(p.created_at)}
                      </div>
                      {p.note ? (
                        <div className="mt-0.5 text-xs text-muted-foreground">{p.note}</div>
                      ) : null}
                      {p.photo ? (
                        <a
                          href={p.photo}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1.5 block w-fit"
                        >
                          <img
                            src={p.photo}
                            alt={`Sneh: ${p.lokalita}`}
                            loading="lazy"
                            className="h-16 w-24 rounded-md object-cover"
                          />
                        </a>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        className="shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold text-white"
                        style={{ background: snowColor(p.depth) }}
                      >
                        {p.depth} cm
                      </span>
                      {isStaff && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          title="Vymazať hlásenie"
                          aria-label={`Vymazať hlásenie: ${p.lokalita}`}
                          onClick={() => setDeleteTarget(p)}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </TabsContent>
            <TabsContent value="foto">
              {photoPoints.length ? (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {photoPoints.map((p) => (
                    <li
                      key={p.id}
                      className="overflow-hidden rounded-xl border border-border bg-card/40"
                    >
                      <a
                        href={p.photo ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="block"
                      >
                        <img
                          src={p.photo ?? undefined}
                          alt={`Sneh: ${p.lokalita}`}
                          loading="lazy"
                          className="aspect-square w-full object-cover"
                        />
                      </a>
                      <div className="flex items-center justify-between gap-2 p-2 text-xs">
                        <span className="min-w-0 truncate">{p.lokalita}</span>
                        <span
                          className="shrink-0 rounded-full px-2 py-0.5 font-bold text-white"
                          style={{ background: snowColor(p.depth) }}
                        >
                          {p.depth} cm
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Zatiaľ nikto nepriložil fotku.</p>
              )}
            </TabsContent>
          </Tabs>
        </>
      )}

      <button
        type="button"
        onClick={() => setFormOpen(true)}
        className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 inline-flex h-14 items-center gap-2 rounded-full bg-gradient-primary px-5 font-semibold text-primary-foreground shadow-glow sm:left-auto sm:right-6 sm:translate-x-0"
      >
        <Plus className="h-5 w-5" /> Nahlásiť sneh
      </button>

      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent
          className="sm:max-w-md"
          onEscapeKeyDown={(e) => {
            if (deleting) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (deleting) e.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Vymazať hlásenie snehovej pokrývky?</DialogTitle>
            <DialogDescription>
              {deleteTarget?.lokalita} — {deleteTarget?.depth} cm. Hlásenie sa odstráni z mapy aj
              prehľadov.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>
              Zrušiť
            </Button>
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
            <DialogDescription>
              Hlásiť môže ktokoľvek. Výška sa zobrazí na mape 24 hodín.
            </DialogDescription>
          </DialogHeader>
          <SnowForm onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
