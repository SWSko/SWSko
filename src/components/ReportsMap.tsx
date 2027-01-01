import { logError } from "@/lib/log-error";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import SingleReportImageButton from "@/components/SingleReportImageButton";
import ReportStillValid from "@/components/ReportStillValid";
import ReportVotes from "@/components/ReportVotes";
import { useHeatMode } from "@/lib/heat";
import HeatLayer, { HEAT_SCALES, HeatToggle, type HeatPoint } from "@/components/HeatLayer";
import { useEffect, useMemo, useRef, useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import type { TranslationKey } from "@/i18n/dictionaries";
type TFn = (k: TranslationKey, vars?: Record<string, string | number>) => string;
import { MapContainer, GeoJSON, Marker, Circle, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import type { Feature, FeatureCollection } from "geojson";
import { loadGeo } from "@/lib/geo-cache";
import type { Report } from "@/lib/reports.functions";
import { periodText, type ReportPeriod } from "@/lib/report-period";
import { JAV_STYLE, javBreakdown, styleForJav } from "@/lib/jav-style";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { radiusKmForJav, FALLBACK_RADIUS_KM, FALLBACK_OPACITY } from "@/lib/report-extent";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n";
import { javLabel } from "@/lib/jav-i18n";

delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: string })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const capitalized = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hlaseniaWord(n: number, t: TFn): string {
  if (n === 1) return t("map.reports.wordSingular");
  if (n >= 2 && n <= 4) return t("map.reports.wordFew");
  return t("map.reports.wordMany");
}

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const layer = L.geoJSON(data);
    const bounds = layer.getBounds();
    const fit = () => {
      map.invalidateSize({ animate: false });
      map.setMinZoom(0);
      map.setMaxBounds(undefined as unknown as L.LatLngBoundsExpression);
      map.fitBounds(bounds, { padding: [12, 12], animate: false });
      map.setMaxBounds(bounds.pad(0.5));
      map.setMinZoom(map.getZoom());
    };
    fit();
    const t = window.setTimeout(fit, 200);
    const ro = new ResizeObserver(() => fit());
    ro.observe(map.getContainer());
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
    };
  }, [data, map]);
  return null;
}

function ZoomWatch({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) });
  useEffect(() => onZoom(map.getZoom()), [map, onZoom]);
  return null;
}

/** Klik do mapy pri výbere polohy pre rýchle hlásenie. */
function ClickPicker({
  active,
  onPoint,
}: {
  active: boolean;
  onPoint: (p: { lat: number; lon: number }) => void;
}) {
  useMapEvents({
    click: (e) => {
      if (active) onPoint({ lat: e.latlng.lat, lon: e.latlng.lng });
    },
  });
  return null;
}

function clusterIcon(group: Report[]): L.DivIcon {
  // Len dominantný jav a počet: viac ikon v jednom zhluku pôsobilo ako šum.
  const breakdown = javBreakdown(group);
  const allAuto = group.every((r) => r.is_auto);
  const newest = Math.max(...group.map((r) => new Date(r.created_at).getTime()));
  const old = Date.now() - newest > 20 * 60 * 1000;
  const badge =
    group.length > 1
      ? `<span class="reports-jav-count">${group.length > 99 ? "99+" : group.length}</span>`
      : "";
  const cls = `reports-jav-pin${allAuto ? " is-auto" : ""}${old ? " is-old" : ""}`;
  return L.divIcon({
    className: "reports-jav-marker",
    html: `<span class="${cls}" style="--pin:${breakdown[0].color}"><span class="reports-jav-emoji">${breakdown[0].emoji}</span>${badge}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

/** Zdieľanie hlásenia: systémové zdieľanie v mobile, inak skopíruje odkaz. */
async function shareReport(r: Report, t: (k: TranslationKey) => string) {
  const url = typeof window !== "undefined" ? window.location.href : "https://swsko.sk/hlasenia";
  const text = `${javLabel(r.typ_javu, t)} — ${r.lokalita}${r.okres ? ` (${r.okres})` : ""}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: "Severe Weather Slovakia", text, url });
      return;
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast.success(t("map.reports.copied"));
  } catch {
    /* zrušené používateľom */
  }
}

export default function ReportsMap({
  reports: allReports,
  geoUrl = "/data/sk-districts.geojson",
  center = [48.7, 19.7],
  picking = false,
  onPoint,
  point = null,
  period = 0,
  children,
}: {
  reports: Report[];
  okresCounts?: Record<string, number>;
  /** okresy krajiny — SK, CZ alebo AT */
  geoUrl?: string;
  center?: [number, number];
  /** výber polohy klikom do mapy (rýchle hlásenie) */
  picking?: boolean;
  onPoint?: (p: { lat: number; lon: number }) => void;
  point?: { lat: number; lon: number } | null;
  /** zvolené obdobie v hodinách (0 = aktuálne) – podľa neho sa počíta súhrn nad mapou */
  period?: ReportPeriod;
  /** prekrytie nad mapou (napr. rýchle hlásenie) */
  children?: React.ReactNode;
}) {
  const t = useT();
  const [humansOnly, setHumansOnly] = useState(false);
  const [heat, setHeat] = useHeatMode("reports");
  const autoCount = allReports.filter((r) => r.is_auto).length;
  const lastHour = useMemo(() => {
    const since = Date.now() - 60 * 60 * 1000;
    const recent = period
      ? allReports
      : allReports.filter((r) => new Date(r.created_at).getTime() >= since);
    return { total: recent.length, breakdown: javBreakdown(recent) };
  }, [allReports, period]);
  const reports = useMemo(
    () => (humansOnly ? allReports.filter((r) => !r.is_auto) : allReports),
    [allReports, humansOnly],
  );
  const heatPoints = useMemo<HeatPoint[]>(
    () =>
      reports
        .filter((r) => r.lat != null && r.lon != null)
        .map((r) => ({ lat: Number(r.lat), lon: Number(r.lon), v: 1 })),
    [reports],
  );
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [zoom, setZoom] = useState(7);
  const isMobile = useIsMobile();
  const [selected, setSelected] = useState<Report[] | null>(null);
  const [selectedOkres, setSelectedOkres] = useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  // Na mobile je detail pod vysokou mapou – po výbere ho posunieme do zorného poľa.
  useEffect(() => {
    if (!selected || !isMobile) return;
    const t = window.setTimeout(
      () => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      50,
    );
    return () => window.clearTimeout(t);
  }, [selected, isMobile]);

  useEffect(() => {
    setSelected(null);
  }, [reports]);

  useEffect(() => {
    let cancel = false;
    loadGeo(geoUrl)
      .then((d) => {
        if (!cancel) setGeo(d);
      })
      .catch(logError("ReportsMap"));
    return () => {
      cancel = true;
    };
  }, [geoUrl]);

  const reportsByOkres = useMemo(() => {
    const m: Record<string, Report[]> = {};
    for (const r of reports) {
      if (!r.okres) continue;
      const key = normalize(r.okres);
      (m[key] ||= []).push(r);
    }
    // newest first
    for (const k of Object.keys(m)) {
      m[k].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    return m;
  }, [reports]);

  /** ťažiská okresov — fallback pre hlásenia bez súradníc */
  const okresCenters = useMemo(() => {
    const m: Record<string, [number, number]> = {};
    for (const f of geo?.features ?? []) {
      const name = (f.properties as { name?: string } | undefined)?.name ?? "";
      if (!name) continue;
      const c = L.geoJSON(f).getBounds().getCenter();
      m[normalize(name)] = [c.lat, c.lng];
    }
    return m;
  }, [geo]);

  /** plochy dosahu javov — presné okolie hlásenia, nie celý okres */
  const areas = useMemo(() => {
    return reports.map((r) => {
      const hasCoords = r.lat != null && r.lon != null;
      const center: [number, number] | null = hasCoords
        ? [Number(r.lat), Number(r.lon)]
        : (okresCenters[normalize(r.okres ?? "")] ?? null);
      if (!center) return null;
      const { color } = styleForJav(r.typ_javu);
      return {
        id: r.id,
        center,
        color,
        radiusKm: hasCoords ? radiusKmForJav(r.typ_javu) : FALLBACK_RADIUS_KM,
        opacity: hasCoords ? 0.3 : FALLBACK_OPACITY,
      };
    });
  }, [reports, okresCenters]);

  const styleFn = (feature?: Feature) => {
    const name = (feature?.properties as { name?: string } | undefined)?.name ?? "";
    const isActive = selectedOkres !== null && normalize(name) === selectedOkres;
    // okresy sú len podklad — jav sa kreslí presnou plochou navrch
    return {
      ...DISTRICT_BASE_STYLE,
      weight: isActive ? 2 : DISTRICT_BASE_STYLE.weight,
      fillColor: isActive ? "var(--district-active-fill)" : DISTRICT_BASE_STYLE.fillColor,
      fillOpacity: isActive ? 0.6 : DISTRICT_BASE_STYLE.fillOpacity,
    };
  };

  const onEach = (feature: Feature, layer: L.Layer) => {
    const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
    const key = normalize(name);
    const list = reportsByOkres[key] ?? [];
    layer.on("click", () => {
      setSelectedOkres(key);
      setSelectedLabel(name);
      setSelected(list.slice(0, 3));
    });
  };

  const clusters = useMemo(() => {
    const withCoords = reports.filter((r) => r.lat != null && r.lon != null);
    const baseCell = isMobile ? 2.2 : 0.55;
    const cell = baseCell / Math.pow(2, Math.max(0, zoom - 7));
    const buckets = new Map<string, Report[]>();
    for (const r of withCoords) {
      const lat = Number(r.lat);
      const lon = Number(r.lon);
      const k = `${Math.round(lat / cell)}:${Math.round(lon / cell)}`;
      const arr = buckets.get(k);
      if (arr) arr.push(r);
      else buckets.set(k, [r]);
    }
    return [...buckets.entries()].map(([k, group]) => {
      const lat = group.reduce((s, r) => s + Number(r.lat), 0) / group.length;
      const lon = group.reduce((s, r) => s + Number(r.lon), 0) / group.length;
      const sorted = [...group].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      return { key: k, lat, lon, group: sorted };
    });
  }, [reports, zoom, isMobile]);

  return (
    <>
      <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {lastHour.total ? (
          <>
            <span className="font-semibold text-foreground">
              {period ? capitalized(periodText(period)) : t("map.reports.lastHour")}:
            </span>
            {lastHour.breakdown.map((b) => (
              <span key={b.typ} className="inline-flex items-center gap-1">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ background: b.color }}
                />
                {b.count}× {javLabel(b.typ, t)}
              </span>
            ))}
          </>
        ) : period ? (
          `Žiadne hlásenia ${periodText(period)}.`
        ) : (
          t("map.reports.noneLastHour")
        )}
      </p>
      <HeatToggle on={heat} onChange={setHeat} labels={["Body", "Hustota"]} />
      <div className="relative w-full overflow-hidden rounded-xl aspect-[4/3] sm:aspect-[2/1]">
        <MapContainer
          ref={mapRef}
          center={center}

          zoom={7}
          style={{ height: "100%", width: "100%", background: "transparent" }}
          zoomControl={typeof window === "undefined" ? true : window.innerWidth >= 768}
          attributionControl={false}
          dragging={true}
          scrollWheelZoom={true}
          doubleClickZoom={true}
          touchZoom={true}
          boxZoom={false}
          keyboard={false}
          maxZoom={12}
          zoomSnap={0.1}
        >
          <NeighborBackdrop />
          <ZoomWatch onZoom={setZoom} />
          {geo ? (
            <>
              <FitToBounds data={geo} />
              <GeoJSON
                key={`${reports.map((r) => r.id).join(",")}|${selectedOkres ?? ""}|${heat}`}
                data={geo}
                style={heat ? (f) => ({ ...styleFn(f), fillOpacity: 0 }) : styleFn}
                onEachFeature={onEach}
              />
              {heat ? (
                <HeatLayer
                  points={heatPoints}
                  clip={geo}
                  stops={HEAT_SCALES.reports}
                  mode="density"
                  radiusKm={20}
                />
              ) : null}
            </>
          ) : null}
          {!heat &&
            areas.map((a) =>
              a ? (
                <Circle
                  key={`area-${a.id}`}
                  center={a.center}
                  radius={a.radiusKm * 1000}
                  pathOptions={{
                    color: a.color,
                    weight: 1.5,
                    fillColor: a.color,
                    fillOpacity: a.opacity,
                    opacity: 0.8,
                  }}
                />
              ) : null,
            )}
          {!heat &&
            clusters.map((c) => (
              <Marker
                key={c.key}
                position={[c.lat, c.lon]}
                icon={clusterIcon(c.group)}
                eventHandlers={{
                  click: () => {
                    const map = mapRef.current;
                    const pts = c.group.map((r) => L.latLng(Number(r.lat), Number(r.lon)));
                    const bounds = L.latLngBounds(pts);
                    const spread = !bounds.getNorthEast().equals(bounds.getSouthWest());
                    if (map && spread && map.getZoom() < 10) {
                      map.flyToBounds(bounds.pad(0.3), {
                        maxZoom: map.getZoom() + 3,
                        duration: 0.5,
                      });
                      return;
                    }
                    setSelectedLabel(null);
                    setSelectedOkres(null);
                    setSelected(c.group);
                  },
                }}
              />
            ))}
          <ClickPicker active={picking} onPoint={(p) => onPoint?.(p)} />
          {point ? (
            <Circle
              center={[point.lat, point.lon]}
              radius={2500}
              pathOptions={{ color: "#38bdf8", fillColor: "#38bdf8", fillOpacity: 0.45 }}
            />
          ) : null}
          <MapFullscreen />
        </MapContainer>
        {children}
        {autoCount > 0 ? (
          <button
            type="button"
            aria-pressed={humansOnly}
            onClick={() => setHumansOnly((v) => !v)}
            className={`absolute left-2 top-2 z-[500] min-h-10 rounded-full md:left-14 border px-3 text-xs font-semibold shadow-lg backdrop-blur ${humansOnly ? "border-primary bg-primary text-primary-foreground" : "border-border/70 bg-background/85 text-foreground"}`}
          >
            {humansOnly ? t("map.reports.showAll") : t("map.reports.humansOnly")}
          </button>
        ) : null}

        <div className="pointer-events-none absolute bottom-2 right-2 z-[500] hidden max-w-[260px] rounded-lg border border-border/70 bg-background/85 px-3 py-2 text-[11px] shadow-lg backdrop-blur sm:block">
          <div className="mb-1 font-medium text-foreground/90">
            {t("map.reports.phenomenonTypes")}
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            {Object.entries(JAV_STYLE).map(([name, s]) => (
              <span key={name} className="flex items-center gap-1.5 text-muted-foreground">
                <span
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px]"
                  style={{ background: s.color, boxShadow: "0 0 0 1px rgba(255,255,255,0.4)" }}
                >
                  {s.emoji}
                </span>
                <span className="truncate">{javLabel(name, t)}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
      {selected ? (
        <div
          ref={detailRef}
          className="mt-2 scroll-mt-36 rounded-lg border border-border bg-card/80 p-3"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="text-sm font-semibold">
              {selectedLabel ? `${t("map.district")} ${selectedLabel} — ` : ""}
              {selectedOkres
                ? `${(reportsByOkres[selectedOkres] ?? []).length} ${hlaseniaWord((reportsByOkres[selectedOkres] ?? []).length, t)}`
                : selected.length
                  ? `${selected.length} ${hlaseniaWord(selected.length, t)}`
                  : t("map.reports.none")}
            </div>
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setSelectedOkres(null);
                setSelectedLabel(null);
              }}
              className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
            >
              {t("common.close")}
            </button>
          </div>
          {selected.length ? (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {javBreakdown(selectedOkres ? (reportsByOkres[selectedOkres] ?? []) : selected).map(
                (b) => (
                  <span
                    key={b.typ}
                    className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/60 px-2 py-0.5 text-[11px]"
                  >
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ background: b.color }}
                    />
                    {javLabel(b.typ, t)} ({b.count})
                  </span>
                ),
              )}
            </div>
          ) : null}
          {selected.length ? (
            <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {selected.map((r) => (
                <li key={r.id} className="border-t border-border/60 pt-2 first:border-0 first:pt-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <span
                        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px]"
                        style={{ background: styleForJav(r.typ_javu).color }}
                      >
                        {styleForJav(r.typ_javu).emoji}
                      </span>
                      {javLabel(r.typ_javu, t)}
                    </span>
                    <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                      {new Date(r.created_at).toLocaleString("sk-SK", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                  <div className="text-xs text-foreground/90">
                    {r.lokalita}
                    {r.okres ? `, ${t("map.district")} ${r.okres}` : ""}
                  </div>
                  {r.text_hlasenia ? (
                    <div className="text-xs text-muted-foreground">{r.text_hlasenia}</div>
                  ) : null}
                  <ReportStillValid report={r} />
                  <ReportVotes report={r} />
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      —{" "}
                      {r.is_auto
                        ? t("map.reports.fromStations")
                        : (r.author_name ?? t("map.reports.anonymous"))}
                    </span>
                    <span className="flex items-center">
                      <SingleReportImageButton report={r} />
                      <button
                        type="button"
                        onClick={() => shareReport(r, t)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 font-semibold text-primary hover:bg-accent/40"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        {t("map.reports.share")}
                      </button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-xs text-muted-foreground">{t("map.reports.noneInDistrict")}</div>
          )}
          {selectedOkres && (reportsByOkres[selectedOkres] ?? []).length > 3 ? (
            <div className="mt-2 text-[11px] text-muted-foreground">
              {t("map.reports.showingLatest", {
                count: (reportsByOkres[selectedOkres] ?? []).length,
              })}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="mt-2 rounded-lg border border-border/70 bg-background/85 px-3 py-2 text-[11px] sm:hidden">
        <div className="mb-1 font-medium text-foreground/90">
          {t("map.reports.phenomenonTypes")}
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {Object.entries(JAV_STYLE).map(([name, s]) => (
            <span key={name} className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px]"
                style={{ background: s.color, boxShadow: "0 0 0 1px rgba(255,255,255,0.4)" }}
              >
                {s.emoji}
              </span>
              <span className="truncate">{javLabel(name, t)}</span>
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
