import MapFullscreen from "@/components/MapFullscreen";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, GeoJSON, ImageOverlay, Pane, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import { CloudRain, Loader2, RefreshCw } from "lucide-react";
import { featureContains, DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import {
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
import { SHMU_BOUNDS } from "@/lib/radar-image";
import { useServerFn } from "@tanstack/react-start";
import { getStationPrecipSums } from "@/lib/station-precip.functions";

/** Pásmo stupnice pre odrazivosť (index do RADAR_BANDS, -1 = pod stupnicou). */
function bandOf(dbz: number): number {
  let b = -1;
  RADAR_BANDS.forEach((band, i) => {
    if (dbz >= band.min) b = i;
  });
  return b;
}

/** Názov súboru snímku SHMÚ pre čas (snímky sú po 5 minútach). */
function shmuFileAt(t: number): string {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, "0");
  const day = `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}`;
  return `${day}/T_PABV22_C_LZIB_${day}${p(d.getUTCHours())}${p(d.getUTCMinutes())}00.hdf`;
}

/** Ako ďaleko do minulosti hľadáme začiatok zrážok v okrese. */
const HISTORY_MIN = 120;
/** koľko mokrých buniek (~5 km²) musí okres mať, aby sme ho v snímku brali ako „prší“ */
const HISTORY_MIN_CELLS = 4;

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

/**
 * Radarové echo vykreslené presne tak, ako ho vidí radar — bunka po bunke,
 * nie ako obal celej oblasti.
 */
function PrecipRaster({
  grid,
  analysis,
}: {
  grid: PrecipGrid | null;
  analysis: PrecipAnalysis | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (!grid || !analysis) return;
    const canvas = document.createElement("canvas");
    canvas.width = grid.cols;
    canvas.height = grid.rows;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(grid.cols, grid.rows);
    const paint = (idx: number, level: number) => {
      const [r, g, b] = level === 2 ? [244, 63, 94] : [56, 189, 248];
      const o = idx * 4;
      img.data[o] = r;
      img.data[o + 1] = g;
      img.data[o + 2] = b;
      img.data[o + 3] = level === 2 ? 215 : 165;
    };
    for (const cell of analysis.cells) for (const p of cell.pixels) paint(p.idx, p.level);
    ctx.putImageData(img, 0, 0);

    const bounds = L.latLngBounds(
      [grid.latOf(grid.rows - 0.5), grid.lonOf(-0.5)],
      [grid.latOf(-0.5), grid.lonOf(grid.cols - 0.5)],
    );
    const overlay = L.imageOverlay(canvas.toDataURL(), bounds, {
      opacity: 1,
      interactive: false,
      className: "precip-raster",
    }).addTo(map);
    return () => {
      overlay.remove();
    };
  }, [grid, analysis, map]);
  return null;
}

function applyPersistenceGrid(
  current: PrecipGrid,
  previous: PrecipGrid | null,
): PrecipGrid {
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
  const [stations1h, setStations1h] = useState<Array<{ name: string; lat: number; lon: number; mm: number }>>([]);
  /** od kedy v okrese prší (čas v ms, „long“ = dlhšie než HISTORY_MIN); null = ešte sa počíta */
  const [since, setSince] = useState<Record<string, number | "long"> | null>(null);
  const [frames, setFrames] = useState<number[]>([]);
  const [frameIndex, setFrameIndex] = useState(0);
  const shmuFramesRef = useRef<ShmuFrame[]>([]);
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
        const shmu = country === "SK" ? await fetchShmuFrames() : [];
        shmuFramesRef.current = shmu;
        const list = shmu.length ? shmu.map((f) => f.time) : await fetchPrecipFrames();
        if (cancel || !list.length) return;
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
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [conf.geo]);

  const activeTime = frames.length ? frames[Math.min(frameIndex, frames.length - 1)] : undefined;

  const load = useCallback(() => {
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
          setShmuFile(frame.file);
          return g;
        }
      }
      setShmuFile(null);
      // záloha: farebné dlaždice RainViewer
      return await fetchPrecipGrid(isLive ? undefined : activeTime, config.classify, bbox);
    };
    loadGrid()
      .then((g) => {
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
      .finally(() => setLoading(false));
  }, [isLive, activeTime, config, bbox]);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 5 * 60 * 1000);
    return () => window.clearInterval(t);
  }, [load]);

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
        bearing: radarField ? (radarMotionAt(radarField, c.center[0], c.center[1])?.bearing ?? null) : null,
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

  /** Typická najvyššia odrazivosť v okrese (3. najvyššia bunka – jeden šumový pixel nerozhodne). */
  const okresPeak = useMemo(() => {
    const all = new Map<string, number[]>();
    if (!grid?.dbz || !analysis) return new Map<string, number>();
    for (const c of analysis.cells)
      for (const p of c.pixels) {
        const o = okresAt(grid, p.idx);
        const v = grid.dbz[p.idx] ?? 0;
        if (!o || !v) continue;
        if (!all.has(o)) all.set(o, []);
        all.get(o)!.push(v);
      }
    const out = new Map<string, number>();
    for (const [o, list] of all) {
      // 75. percentil: typická silnejšia časť zrážok, nie ojedinelé jadro
      list.sort((a, b) => b - a);
      out.set(o, list[Math.floor(list.length * 0.25)]!);
    }
    return out;
  }, [grid, analysis, okresAt]);

  const okresKey = (analysis?.okresy ?? []).map((o) => o.name).join("|");

  // od kedy v okrese prší: staršie snímky SHMÚ po 5 min, kým okres nie je dva snímky po sebe suchý
  useEffect(() => {
    setSince(null);
    if (!isLive || !grid || !shmuFile || !okresKey) return;
    let cancel = false;
    const names = okresKey.split("|");
    const pending = new Set(names);
    const start: Record<string, number> = Object.fromEntries(names.map((n) => [n, grid.time]));
    const dry: Record<string, number> = {};
    // prah buniek: max. HISTORY_MIN_CELLS, pri malých okresoch toľko, koľko tam prší teraz
    const need = new Map<string, number>();
    for (let i = 0; i < grid.levels.length; i++) {
      if (!grid.levels[i]) continue;
      const o = okresAt(grid, i);
      if (o && pending.has(o)) need.set(o, Math.min(HISTORY_MIN_CELLS, (need.get(o) ?? 0) + 1));
    }
    void (async () => {
      for (let k = 1; k <= HISTORY_MIN / 5 && pending.size; k++) {
        const t = grid.time - k * 5 * 60_000;
        const g = await fetchShmuPrecipGridClient(shmuFileAt(t));
        if (cancel) return;
        if (!g) continue; // chýbajúci snímok preskočíme
        const counts = new Map<string, number>();
        for (let i = 0; i < g.levels.length; i++) {
          if (!g.levels[i]) continue;
          const o = okresAt(g, i);
          if (o && pending.has(o)) counts.set(o, (counts.get(o) ?? 0) + 1);
        }
        for (const n of [...pending]) {
          if ((counts.get(n) ?? 0) >= (need.get(n) ?? HISTORY_MIN_CELLS)) {
            start[n] = t;
            dry[n] = 0;
          } else if ((dry[n] = (dry[n] ?? 0) + 1) >= 2) pending.delete(n);
        }
      }
      if (cancel) return;
      const out: Record<string, number | "long"> = { ...start };
      for (const n of pending) out[n] = "long";
      setSince(out);
    })();
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid?.time, okresKey, shmuFile, isLive]);

  // úhrn za poslednú hodinu zo staníc SHMÚ (len Slovensko)
  useEffect(() => {
    if (country !== "SK") return;
    let cancel = false;
    fetchSums({ data: { hours: 1 } })
      .then((r) => {
        if (!cancel) setStations1h(r.stations);
      })
      .catch(() => {});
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

  const drift = useMemo(() => (radarField ? radarDrift(radarField) : null), [radarField]);

  const intensityOf = (name: string, maxLevel: 1 | 2) => {
    const peak = okresPeak.get(name);
    const band = peak != null ? bandOf(peak) : -1;
    if (band >= 0) return { color: RADAR_BANDS[band]!.color, label: t(RADAR_BANDS[band]!.labelKey as "map.scale.lightRain"), peak: peak! };
    return { color: PRECIP_LEVELS[maxLevel].color, label: PRECIP_LEVELS[maxLevel].label, peak: 0 };
  };

  const rows = [...(analysis?.okresy ?? [])]
    .map((o) => ({ ...o, ...intensityOf(o.name, o.maxLevel) }))
    .sort((a, b) => b.peak - a.peak || b.maxLevel - a.maxLevel || b.cells - a.cells);

  const sinceText = (name: string) => {
    if (!since) return "…";
    const v = since[name];
    if (v == null) return "…";
    if (v === "long") return t("map.precip.sinceLong");
    if (grid && v >= grid.time) return t("map.precip.sinceNow");
    return new Date(v).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });
  };

  const okresLevel = useMemo(() => {
    const m: Record<string, number> = {};
    for (const o of analysis?.okresy ?? []) m[normalize(o.name)] = o.maxLevel;
    return m;
  }, [analysis]);

  const styleFn = () => ({ ...DISTRICT_BASE_STYLE });
  const outlineStyle = (feature?: Feature) => {
    const name = (feature?.properties as { name?: string } | undefined)?.name ?? "";
    return okresLevel[normalize(name)]
      ? { color: "#e0f2fe", weight: 2, opacity: 0.95, fill: false }
      : { color: "#ffffff", weight: 0.6, opacity: 0.25, fill: false };
  };

  const onEach = (feature: Feature, layer: L.Layer) => {
    const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
    const lvl = okresLevel[normalize(name)] ?? 0;
    const desc = lvl ? intensityOf(name, lvl as 1 | 2).label : translate(lang, "map.precip.none");
    layer.bindTooltip(
      `<div class="reports-tt">
         <div class="reports-tt-title">🌧️ ${translate(lang, "map.precip.district")} ${escapeHtml(name)}</div>
         <div class="reports-tt-sub">${escapeHtml(desc)}</div>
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
                analysis?.okresy.length
                  ? t("map.precip.overDistricts", { count: analysis.okresy.length })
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
      <div className={`relative w-full overflow-hidden rounded-xl border border-border bg-map-surface ${mapAspectClass(area)}`}>
        <MapContainer
          center={conf.center}
          zoom={7}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          zoomControl
          attributionControl={false}
          dragging
          scrollWheelZoom={false}
          doubleClickZoom
          touchZoom
          boxZoom={false}
          keyboard={false}
          maxZoom={12}
          zoomSnap={0.1}
        >
          {geo ? (
            <>
              <FitArea geo={geo} area={area} />
              <GeoJSON
                key={`precip-${grid?.time ?? 0}-${okresKey}`}
                data={geo}
                style={styleFn}
                onEachFeature={onEach}
              />
            </>
          ) : null}

          {shmuFile ? (
            // skutočný radarový obraz SHMÚ (rovnaké farby ako stupnica pod mapou)
            <Pane name="precip-radar" style={{ zIndex: 450 }}>
              <ImageOverlay
                key={shmuFile}
                url={`/api/public/radar/shmu/image?f=${encodeURIComponent(shmuFile)}`}
                bounds={[
                  [SHMU_BOUNDS.south, SHMU_BOUNDS.west],
                  [SHMU_BOUNDS.north, SHMU_BOUNDS.east],
                ]}
                opacity={0.85}
              />
            </Pane>
          ) : (
            <PrecipRaster grid={grid} analysis={analysis} />
          )}
          {geo && shmuFile ? (
            // hranice okresov nad radarom, okresy so zrážkami zvýraznené
            <Pane name="precip-outline" style={{ zIndex: 460, pointerEvents: "none" }}>
              <GeoJSON key={`outline-${okresKey}`} data={geo} interactive={false} style={outlineStyle} />
            </Pane>
          ) : null}
          <MapFullscreen />
        </MapContainer>
      </div>

      <MapTimeline
        frames={frames}
        index={frameIndex}
        onIndex={setFrameIndex}
        loading={loading}
      />

      {/* legenda */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs">
        {isSk ? (
          <>
            {RADAR_BANDS.map((b) => (
              <span
                key={b.min}
                className="flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground"
              >
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: b.color }} />
                {t(b.labelKey as "map.scale.lightRain")}
              </span>
            ))}
            <span className="flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground">
              <span className="inline-block h-2.5 w-3.5 rounded-sm border-2 border-sky-100" />
              {t("map.precip.outlineLegend")}
            </span>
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
            <div className="mb-1.5 font-medium text-foreground/90">{t("map.precip.byDistrict")}</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left">
                <thead className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-1 pr-3 font-medium">{t("map.precip.col.district")}</th>
                    <th className="py-1 pr-3 font-medium">{t("map.precip.col.intensity")}</th>
                    {isSk && isLive ? (
                      <th className="py-1 pr-3 font-medium">{t("map.precip.col.since")}</th>
                    ) : null}
                    {isSk ? (
                      <th className="py-1 font-medium">{t("map.precip.col.station")}</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {rows.map((o) => {
                    const st = okresStation.get(o.name);
                    return (
                      <tr key={o.name}>
                        <td className="py-1.5 pr-3 font-medium text-foreground">{o.name}</td>
                        <td className="py-1.5 pr-3">
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: o.color }} />
                            {o.label}
                          </span>
                        </td>
                        {isSk && isLive ? (
                          <td className="py-1.5 pr-3 tabular-nums text-muted-foreground">{sinceText(o.name)}</td>
                        ) : null}
                        {isSk ? (
                          <td className="py-1.5 tabular-nums text-muted-foreground">
                            {st ? (
                              <>
                                <span className="font-semibold text-foreground">{fmtMm(st.mm)} mm</span> · {st.name}
                              </>
                            ) : (
                              "–"
                            )}
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <span className="text-muted-foreground">
            {loading
              ? t("map.precip.loadingData")
              : failed
                ? t("map.precip.loadFailed")
                : t("map.precip.currentlyDry", { over: translate(lang, `map.precip.over.${country}`) })}
          </span>
        )}
      </div>

      <div className="mt-3 flex justify-center">
        <PrecipImageExport
          cells={cells}
          okresy={analysis?.okresy ?? []}
          frameTime={grid?.time ?? Date.now()}
          country={country}
        />
      </div>
    </>
  );
}
