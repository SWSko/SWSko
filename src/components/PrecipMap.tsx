import { MapActionBar } from "@/components/MapActions";
// @refresh reset
// Remount Leaflet after Fast Refresh cleanup; its disposed map cannot be reused.
import { logError } from "@/lib/log-error";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, GeoJSON } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import { CloudRain, Loader2, RefreshCw } from "lucide-react";
import { featureContains, DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import {
  cellSizeKm,
  fetchPrecipGrid,
  fetchPrecipFrames,
  PRECIP_LEVELS,
  type PrecipGrid,
  type PrecipBBox,
} from "@/lib/precip-field";
import type { CountryCode } from "@/lib/countries";
import { applyPersistence } from "@/lib/precip-clusters";
import { fetchShmuFrames, fetchShmuPrecipGridClient, type ShmuFrame } from "@/lib/precip-shmu";
import MapTimeline from "@/components/MapTimeline";
import { analyzePrecip, type PrecipAnalysis } from "@/lib/precip-cells";
import { useRadarMotion } from "@/hooks/useRadarMotion";
import { radarDrift, radarMotionAt } from "@/lib/radar-motion";
import { compassLabel } from "@/lib/storm-cells";
import PrecipImageExport from "@/components/PrecipImageExport";
import { loadRadarTuning, type RadarTuningConfig } from "@/lib/radar-tuning";
import { useT, useLanguage, translate } from "@/i18n";
import { FitArea } from "@/components/MapArea";
import { mapAspectClass } from "@/lib/map-area";
import { RADAR_BANDS } from "@/components/RadarScale";
import { districtIsWet, districtPeak, featureAreaKm2 } from "@/lib/precip-districts";
import { PRECIP_GROUPS, precipGroupMax, precipGroupOf } from "@/lib/precip-scale";
import { useServerFn } from "@tanstack/react-start";
import { getStationPrecipSums } from "@/lib/station-precip.functions";
import { useQuery } from "@tanstack/react-query";
import { getSkObservations } from "@/lib/observations.functions";
import {
  KIND_COLORS,
  KIND_ICON,
  type DistrictKind,
  fmtTemp,
  freshTempPoints,
  kindColor,
  kindsByDistrict,
  kindsBySnowLine,
  precipLabelKey,
} from "@/lib/precip-type";
import { fetchIconDistricts } from "@/lib/district-forecast.data";
import SK_SEATS from "@/lib/sk-district-seats.json";
import { SHMU_STATION_ALT } from "@/lib/shmu-station-alt";

/** Pásmo stupnice pre odrazivosť (index do RADAR_BANDS, -1 = pod stupnicou). */
function bandOf(dbz: number): number {
  let b = -1;
  RADAR_BANDS.forEach((band, i) => {
    if (dbz >= band.min) b = i;
  });
  return b;
}

function fmtMm(mm: number): string {
  if (mm > 0 && mm < 0.1) return "<0,1";
  return mm >= 10 ? String(Math.round(mm)) : mm.toFixed(1).replace(".", ",");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function applyPersistenceGrid(current: PrecipGrid, previous: PrecipGrid | null): PrecipGrid {
  if (!previous || previous.cols !== current.cols || previous.rows !== current.rows) return current;
  // echo platí, ak bolo v predošlom snímku aj v blízkom okolí (bunka sa posúva)
  const levels = new Uint8Array(
    applyPersistence(current.levels, previous.levels, current.cols, current.rows),
  );
  return { ...current, levels };
}

type Indexed = { feature: Feature; name: string; bbox: [number, number, number, number] };

/** Výrez, mapové podklady a texty pre jednotlivé krajiny. */
const COUNTRY: Record<
  CountryCode,
  { geo: string; center: [number, number]; bbox: PrecipBBox; over: string }
> = {
  SK: {
    geo: "/data/sk-districts.geojson",
    center: [48.7, 19.7],
    bbox: { minLat: 47.5, maxLat: 49.8, minLon: 16.6, maxLon: 22.8 },
    over: "nad Slovenskom",
  },
  CZ: {
    geo: "/data/cz-districts.geojson",
    center: [49.8, 15.5],
    bbox: { minLat: 48.5, maxLat: 51.1, minLon: 12.0, maxLon: 18.9 },
    over: "nad Českom",
  },
  PL: {
    geo: "/data/pl-districts.geojson",
    center: [52.1, 19.4],
    bbox: { minLat: 48.9, maxLat: 55.0, minLon: 13.9, maxLon: 24.3 },
    over: "nad Poľskom",
  },
  HU: {
    geo: "/data/hu-districts.geojson",
    center: [47.1, 19.4],
    bbox: { minLat: 45.6, maxLat: 48.7, minLon: 16.0, maxLon: 22.95 },
    over: "nad Maďarskom",
  },
  AT: {
    geo: "/data/at-districts.geojson",
    center: [47.6, 13.6],
    bbox: { minLat: 46.3, maxLat: 49.1, minLon: 9.4, maxLon: 17.2 },
    over: "nad Rakúskom",
  },
};

export default function PrecipMap({ country = "SK" }: { country?: CountryCode } = {}) {
  const t = useT();
  const { lang } = useLanguage();
  const conf = COUNTRY[country];
  // zrážky len pre krajinu (bez výrezu okolia)
  const area = "sk" as const;
  const bbox = conf.bbox;
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [grid, setGrid] = useState<PrecipGrid | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [config, setConfig] = useState<RadarTuningConfig>({
    classify: {},
    cluster: {},
    persistence: true,
  });
  const radarField = useRadarMotion(true);
  const [shmuFile, setShmuFile] = useState<string | null>(null);
  const fetchSums = useServerFn(getStationPrecipSums);
  const [stations1h, setStations1h] = useState<
    Array<{ name: string; lat: number; lon: number; mm: number }>
  >([]);
  const [frames, setFrames] = useState<number[]>([]);
  const [frameIndex, setFrameIndex] = useState(0);
  const shmuFramesRef = useRef<ShmuFrame[]>([]);
  /** zoznam snímok už prišiel (aj prázdny) – dovtedy nenačítavať, inak by sa použila záloha RainViewer */
  const [framesTried, setFramesTried] = useState(false);
  /** poradie požiadaviek – neskoro doručená staršia odpoveď neprepíše novšiu */
  const reqRef = useRef(0);
  const framesRef = useRef<number[]>([]);
  const indexRef = useRef(0);
  const prevGridRef = useRef<PrecipGrid | null>(null);
  framesRef.current = frames;
  indexRef.current = frameIndex;
  const isLive = frames.length === 0 || frameIndex >= frames.length - 1;

  useEffect(() => {
    setConfig(loadRadarTuning());
  }, []);

  // dostupné radarové snímky (~2 h dozadu)
  useEffect(() => {
    let cancel = false;
    const loadFrames = () => {
      void (async () => {
        // primárny zdroj: radar SHMÚ (len SK), záloha: RainViewer
        const fresh = country === "SK" ? await fetchShmuFrames() : [];
        // keď sa obnova nepodarí, ostávajú naposledy známe snímky
        const shmu = fresh.length ? fresh : shmuFramesRef.current;
        shmuFramesRef.current = shmu;
        const list = shmu.length ? shmu.map((f) => f.time) : await fetchPrecipFrames();
        if (cancel) return;
        setFramesTried(true);
        if (!list.length) return;
        const wasLive =
          framesRef.current.length === 0 || indexRef.current >= framesRef.current.length - 1;
        setFrames(list);
        if (wasLive) setFrameIndex(list.length - 1);
      })();
    };
    loadFrames();
    const t = window.setInterval(loadFrames, 5 * 60 * 1000);
    return () => {
      cancel = true;
      window.clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancel = false;
    fetch(conf.geo)
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(logError("PrecipMap"));
    return () => {
      cancel = true;
    };
  }, [conf.geo]);

  const activeTime = frames.length ? frames[Math.min(frameIndex, frames.length - 1)] : undefined;

  const load = useCallback(() => {
    const req = ++reqRef.current;
    setLoading(true);
    const loadGrid = async () => {
      const shmu = shmuFramesRef.current;
      if (shmu.length) {
        const frame = isLive
          ? shmu[shmu.length - 1]
          : shmu.reduce((best, f) =>
              Math.abs(f.time - (activeTime ?? 0)) < Math.abs(best.time - (activeTime ?? 0))
                ? f
                : best,
            );
        const g = await fetchShmuPrecipGridClient(frame.file);
        if (g) {
          if (req === reqRef.current) setShmuFile(frame.file);
          return g;
        }
      }
      if (req === reqRef.current) setShmuFile(null);
      // záloha: farebné dlaždice RainViewer
      return await fetchPrecipGrid(isLive ? undefined : activeTime, config.classify, bbox);
    };
    loadGrid()
      .then((g) => {
        if (req !== reqRef.current) return;
        if (!g) {
          setGrid(null);
          setFailed(true);
          return;
        }
        setFailed(false);
        if (isLive && config.persistence) {
          const persisted = applyPersistenceGrid(g, prevGridRef.current);
          setGrid(persisted);
          prevGridRef.current = g;
        } else {
          setGrid(g);
        }
      })
      .finally(() => req === reqRef.current && setLoading(false));
  }, [isLive, activeTime, config, bbox]);

  useEffect(() => {
    if (!framesTried) return;
    load();
    const t = window.setInterval(load, 5 * 60 * 1000);
    return () => window.clearInterval(t);
  }, [load, framesTried]);

  // po neúspechu skúšame ďalej sami, netreba obnovovať stránku
  useEffect(() => {
    if (!failed) return;
    const t = window.setInterval(load, 20_000);
    window.addEventListener("online", load);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("online", load);
    };
  }, [failed, load]);

  // index okresov s bounding boxmi (rýchle vyhľadanie okresu pre bod)
  const index = useMemo<Indexed[]>(() => {
    if (!geo) return [];
    return geo.features.map((feature) => {
      const b = L.geoJSON(feature).getBounds();
      return {
        feature,
        name: (feature.properties as { name?: string } | undefined)?.name ?? "",
        bbox: [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()] as [
          number,
          number,
          number,
          number,
        ],
      };
    });
  }, [geo]);

  const resolveOkres = useCallback(
    (lat: number, lon: number): string | null => {
      for (const it of index) {
        if (lat < it.bbox[0] || lat > it.bbox[2] || lon < it.bbox[1] || lon > it.bbox[3]) continue;
        if (featureContains(it.feature, lon, lat)) return it.name || null;
      }
      return null;
    },
    [index],
  );

  const analysis = useMemo<PrecipAnalysis | null>(() => {
    if (!grid || !index.length) return null;
    const base = analyzePrecip(grid, resolveOkres, config.cluster);
    return {
      ...base,
      cells: base.cells.map((c) => ({
        ...c,
        bearing: radarField
          ? (radarMotionAt(radarField, c.center[0], c.center[1])?.bearing ?? null)
          : null,
      })),
    };
  }, [grid, index, resolveOkres, radarField, config.cluster]);

  // okres každej bunky mriežky (geometria SHMÚ je rovnaká pre všetky snímky) – počíta sa raz, lenivo
  const cellOkres = useMemo(() => {
    if (!grid || !index.length) return null;
    return { arr: new Int16Array(grid.cols * grid.rows).fill(-2), names: index.map((i) => i.name) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid?.cols, grid?.rows, index]);
  const okresAt = useCallback(
    (g: PrecipGrid, idx: number): string | null => {
      if (!cellOkres) return null;
      let v = cellOkres.arr[idx]!;
      if (v === -2) {
        const cx = idx % g.cols;
        const name = resolveOkres(g.latOf((idx - cx) / g.cols), g.lonOf(cx));
        v = name ? cellOkres.names.indexOf(name) : -1;
        cellOkres.arr[idx] = v;
      }
      return v >= 0 ? cellOkres.names[v]! : null;
    },
    [cellOkres, resolveOkres],
  );

  /**
   * Intenzita zrážok v okrese (dBZ) zo všetkých jeho mokrých buniek. Zhluky z `analysis` sa nehodia:
   * erózia im odreže slabé okraje a okres by vyšiel silnejší.
   */
  const okresPeak = useMemo(() => {
    const all = new Map<string, number[]>();
    if (!grid?.dbz) return new Map<string, number>();
    grid.dbz.forEach((v, idx) => {
      const o = v ? okresAt(grid, idx) : null;
      if (!o) return;
      if (!all.has(o)) all.set(o, []);
      all.get(o)!.push(v);
    });
    return new Map([...all].map(([o, list]) => [o, districtPeak(list)]));
  }, [grid, okresAt]);

  const areas = useMemo(
    () => new Map(index.map((i) => [i.name, featureAreaKm2(i.feature)])),
    [index],
  );
  /** Okresy so zrážkami; okrajový pás slabých zrážok sa za celý okres nepočíta. */
  const wetOkresy = useMemo(() => {
    const all = analysis?.okresy ?? [];
    if (!grid?.dbz) return all;
    return all.filter((o) => {
      const { w, h } = cellSizeKm(48.7);
      return districtIsWet(o.cells, w * h, areas.get(o.name) ?? 0, okresPeak.get(o.name) ?? 0);
    });
  }, [analysis, grid, areas, okresPeak]);

  // úhrn za poslednú hodinu zo staníc SHMÚ (len Slovensko)
  useEffect(() => {
    if (country !== "SK") return;
    let cancel = false;
    fetchSums({ data: { hours: 1 } })
      .then((r) => {
        if (!cancel) setStations1h(r.stations);
      })
      .catch(logError("PrecipMap"));
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, grid?.time]);

  const okresStation = useMemo(() => {
    const m = new Map<string, { name: string; mm: number }>();
    if (!index.length) return m;
    for (const st of stations1h) {
      if (st.mm < 0.1) continue;
      const o = resolveOkres(st.lat, st.lon);
      if (!o) continue;
      const prev = m.get(o);
      if (!prev || st.mm > prev.mm) m.set(o, { name: st.name, mm: st.mm });
    }
    return m;
  }, [stations1h, index, resolveOkres]);

  // druh zrážok (dážď / dážď so snehom / sneženie) – len Slovensko: hranica sneženia ICON-EU
  // a výška okresného mesta; kde ju model nemá, teploty staníc
  const fetchObs = useServerFn(getSkObservations);
  const { data: observations } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    enabled: country === "SK",
    refetchInterval: 10 * 60_000,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  const { data: iconDistricts } = useQuery({
    queryKey: ["icon-eu-districts"],
    queryFn: fetchIconDistricts,
    enabled: country === "SK",
    staleTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });
  const frameTime = grid?.time ?? 0;
  const okresKind = useMemo(() => {
    // teploty sú aktuálne – staršej radarovej snímke by už nemuseli zodpovedať
    if (!index.length || !frameTime) return new Map<string, DistrictKind>();
    if (Date.now() - frameTime > 90 * 60_000) return new Map<string, DistrictKind>();
    const byStations = observations?.length
      ? kindsByDistrict(
          freshTempPoints(
            observations.map((o) => ({
              ...o,
              alt: o.alt ?? SHMU_STATION_ALT[Number(o.id.replace("shmu-", ""))],
            })),
          ),
          resolveOkres,
          index.map((it) => ({
            name: it.name,
            lat: (it.bbox[0] + it.bbox[2]) / 2,
            lon: (it.bbox[1] + it.bbox[3]) / 2,
            elev: SK_SEATS.find((s) => s.name === it.name)?.elev,
          })),
        )
      : new Map<string, DistrictKind>();
    return kindsBySnowLine(iconDistricts?.hourly, SK_SEATS, frameTime, byStations);
  }, [observations, iconDistricts, index, resolveOkres, frameTime]);

  const drift = useMemo(() => (radarField ? radarDrift(radarField) : null), [radarField]);

  const intensityOf = (name: string, maxLevel: 1 | 2) => {
    const peak = okresPeak.get(name);
    const band = peak != null ? bandOf(peak) : -1;
    if (band >= 0) {
      const group = precipGroupOf(peak!);
      const kind = okresKind.get(name)?.kind ?? null;
      return {
        color: kind && kind !== "rain" ? kindColor(kind, group) : RADAR_BANDS[band]!.color,
        label: t(precipLabelKey(group, kind)),
        peak: peak!,
      };
    }
    return { color: PRECIP_LEVELS[maxLevel].color, label: PRECIP_LEVELS[maxLevel].label, peak: 0 };
  };

  const rows = [...wetOkresy]
    .map((o) => ({ ...o, ...intensityOf(o.name, o.maxLevel) }))
    .sort((a, b) => b.peak - a.peak || b.maxLevel - a.maxLevel || b.cells - a.cells);

  const okresLevel = useMemo(() => {
    const m: Record<string, number> = {};
    for (const o of wetOkresy) m[normalize(o.name)] = o.maxLevel;
    return m;
  }, [wetOkresy]);

  // okres so zrážkami vyplnený farbou svojej intenzity, suché okresy prázdne
  const styleFn = (feature?: Feature) => {
    const name = (feature?.properties as { name?: string } | undefined)?.name ?? "";
    const lvl = okresLevel[normalize(name)];
    if (!lvl) return { ...DISTRICT_BASE_STYLE };
    return {
      ...DISTRICT_BASE_STYLE,
      fillColor: intensityOf(name, lvl as 1 | 2).color,
      fillOpacity: 0.72,
      color: "#ffffff",
      weight: 1.2,
      opacity: 0.8,
    };
  };
  const fillKey = rows
    .map((r) => `${r.name}:${r.color}:${r.label}:${okresStation.get(r.name)?.mm ?? ""}`)
    .join("|");

  // okresy zoskupené podľa intenzity (od najsilnejšej)
  const groups: Array<{ label: string; color: string; items: typeof rows }> = [];
  for (const r of rows) {
    const g = groups.find((x) => x.label === r.label);
    if (g) g.items.push(r);
    else groups.push({ label: r.label, color: r.color, items: [r] });
  }

  const onEach = (feature: Feature, layer: L.Layer) => {
    const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
    const lvl = okresLevel[normalize(name)] ?? 0;
    const desc = lvl ? intensityOf(name, lvl as 1 | 2).label : translate(lang, "map.precip.none");
    const st = okresStation.get(name);
    const dk = lvl ? okresKind.get(name) : undefined;
    const kindParts = dk
      ? [
          dk.snowLine != null
            ? translate(lang, "map.precip.snowLine", {
                m: String(Math.round(dk.snowLine / 50) * 50),
              })
            : null,
          Number.isFinite(dk.temp)
            ? translate(lang, "map.precip.districtTemp", { temp: fmtTemp(dk.temp) })
            : null,
          dk.snowHigher ? translate(lang, "map.precip.snowHigher") : null,
        ].filter((x): x is string => !!x)
      : [];
    const kindLine = kindParts.length
      ? `<div class="reports-tt-sub">${escapeHtml(kindParts.join(" · "))}</div>`
      : "";
    const stLine = st
      ? `<div class="reports-tt-sub">${escapeHtml(translate(lang, "map.precip.stationTip", { name: st.name, mm: fmtMm(st.mm) }))}</div>`
      : "";
    layer.bindTooltip(
      `<div class="reports-tt">
         <div class="reports-tt-title">${dk ? KIND_ICON[dk.kind] : "🌧️"} ${translate(lang, "map.precip.district")} ${escapeHtml(name)}</div>
         <div class="reports-tt-sub">${escapeHtml(desc)}</div>
         ${kindLine}
         ${stLine}
       </div>`,
      { sticky: true, direction: "top", opacity: 1, className: "reports-tooltip" },
    );
  };

  const cells = analysis?.cells ?? [];
  const frameLabel = grid
    ? new Date(grid.time).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" })
    : "";
  const isSk = country === "SK" && !!shmuFile;

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
          ) : (
            <CloudRain className="h-3.5 w-3.5 text-sky-400" />
          )}
          {failed
            ? t("map.precip.unavailable")
            : `${
                wetOkresy.length
                  ? t("map.precip.overDistricts", { count: wetOkresy.length })
                  : t("map.precip.currentlyNone")
              }${frameLabel ? ` · ${frameLabel}` : ""}`}
        </span>
        {cells.length && drift ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 text-muted-foreground">
            {drift.speedKmh < 5
              ? t("map.precip.stationary")
              : t("map.precip.drift", {
                  dir: compassLabel(drift.bearing),
                  speed: Math.max(5, Math.round(drift.speedKmh / 5) * 5),
                })}
          </span>
        ) : null}
      </div>
      <div className={`relative w-full overflow-hidden rounded-xl ${mapAspectClass(area)}`}>
        <MapContainer
          center={conf.center}
          zoom={7}
          style={{ height: "100%", width: "100%", background: "transparent" }}
          zoomControl
          attributionControl={false}
          dragging
          scrollWheelZoom={false}
          doubleClickZoom
          touchZoom
          zoomAnimation={false}
          boxZoom={false}
          keyboard={false}
          maxZoom={12}
          zoomSnap={0.1}
        >
          <NeighborBackdrop />
          {geo ? (
            <>
              <FitArea geo={geo} area={area} />
              <GeoJSON
                key={`precip-${grid?.time ?? 0}-${fillKey}`}
                data={geo}
                style={styleFn}
                onEachFeature={onEach}
              />
            </>
          ) : null}

          <MapFullscreen />
        </MapContainer>
      </div>

      <MapTimeline frames={frames} index={frameIndex} onIndex={setFrameIndex} loading={loading} />

      <MapActionBar>
        <PrecipImageExport
          cells={cells}
          okresy={wetOkresy}
          frameTime={grid?.time ?? Date.now()}
          country={country}
        />
      </MapActionBar>

      {/* legenda */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs">
        {isSk ? (
          <>
            {PRECIP_GROUPS.map((g, i) => (
              <span
                key={g.min}
                className="flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground"
              >
                <span className="flex overflow-hidden rounded-sm">
                  {RADAR_BANDS.filter((b) => b.min >= g.min && b.min < precipGroupMax(i)).map(
                    (b) => (
                      <span
                        key={b.min}
                        className="inline-block h-2.5 w-2.5"
                        style={{ backgroundColor: b.color }}
                      />
                    ),
                  )}
                </span>
                {t(g.labelKey)}
              </span>
            ))}
            {(["mixed", "snow"] as const).map((kind) => (
              <span
                key={kind}
                className="flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground"
              >
                <span className="flex overflow-hidden rounded-sm">
                  {KIND_COLORS[kind].map((c) => (
                    <span
                      key={c}
                      className="inline-block h-2.5 w-2.5"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </span>
                {t(`map.precip.kind.${kind}`)}
              </span>
            ))}
          </>
        ) : (
          ([1, 2] as const).map((lvl) => (
            <span
              key={lvl}
              className="flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground"
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: PRECIP_LEVELS[lvl].color,
                  border: lvl === 1 ? "1px dashed currentColor" : undefined,
                  opacity: lvl === 1 ? 0.7 : 1,
                }}
              />
              {PRECIP_LEVELS[lvl].label}
              {lvl === 1 && ` (${t("map.precip.exactEcho")})`}
            </span>
          ))
        )}
        <button
          type="button"
          onClick={load}
          className="ml-auto flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> {t("common.refresh")}
        </button>
      </div>

      <div className="mt-3 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-xs">
        {rows.length ? (
          <>
            <div className="mb-1.5 font-medium text-foreground/90">
              {t("map.precip.byDistrict")}
            </div>
            <div className="space-y-2">
              {groups.map((g) => (
                <div
                  key={g.label}
                  className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3"
                >
                  <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-foreground sm:w-56">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: g.color }}
                    />
                    {g.label}
                    <span className="font-normal text-muted-foreground">({g.items.length})</span>
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {g.items.map((o) => {
                      const st = okresStation.get(o.name);
                      return (
                        <span
                          key={o.name}
                          className="rounded-full border border-border/70 px-2 py-0.5 text-foreground/90"
                          title={
                            st
                              ? t("map.precip.stationTip", { name: st.name, mm: fmtMm(st.mm) })
                              : undefined
                          }
                        >
                          {o.name}
                          {st ? (
                            <span className="ml-1 tabular-nums text-sky-300">
                              {fmtMm(st.mm)} mm
                            </span>
                          ) : null}
                          {okresKind.get(o.name)?.snowHigher ? (
                            <span
                              className="ml-1 text-muted-foreground"
                              title={t("map.precip.snowHigher")}
                            >
                              · {t("map.precip.snowHigherShort")}
                            </span>
                          ) : null}
                        </span>
                      );
                    })}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <span className="text-muted-foreground">
            {loading
              ? t("map.precip.loadingData")
              : failed
                ? t("map.precip.loadFailed")
                : t("map.precip.currentlyDry", {
                    over: translate(lang, `map.precip.over.${country}`),
                  })}
          </span>
        )}
      </div>

      {isSk ? (
        <p className="mt-2 text-[11px] text-muted-foreground sm:text-xs">
          {t("map.precip.kindNote")}
        </p>
      ) : null}
    </>
  );
}
