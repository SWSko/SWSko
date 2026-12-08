import MapFullscreen from "@/components/MapFullscreen";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, GeoJSON, useMap } from "react-leaflet";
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
import { radarMotionAt } from "@/lib/radar-motion";
import { compassLabel } from "@/lib/storm-cells";
import PrecipImageExport from "@/components/PrecipImageExport";
import { loadRadarTuning, type RadarTuningConfig } from "@/lib/radar-tuning";
import { useT, useLanguage, translate } from "@/i18n";
import { FitArea, MapAreaToggle, RegionBackdrop } from "@/components/MapArea";
import { inRegion, mapAspectClass, useMapArea, REGION_BBOX } from "@/lib/map-area";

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
  const [savedArea, setArea] = useMapArea();
  const area = country === "SK" ? savedArea : "sk";
  const bbox = area === "region" ? REGION_BBOX : conf.bbox;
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
        if (g) return g;
      }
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

  // výrez okolia: zrážky kreslíme aj za hranicou (len obraz, prehľady ostávajú pre SR)
  const regionAnalysis = useMemo<PrecipAnalysis | null>(() => {
    if (area !== "region" || !grid) return null;
    return analyzePrecip(grid, (lat, lon) => (inRegion(lat, lon) ? "okolie" : null), config.cluster);
  }, [area, grid, config.cluster]);

  const okresLevel = useMemo(() => {
    const m: Record<string, number> = {};
    for (const o of analysis?.okresy ?? []) m[normalize(o.name)] = o.maxLevel;
    return m;
  }, [analysis]);

  const styleFn = () => ({ ...DISTRICT_BASE_STYLE });

  const onEach = (feature: Feature, layer: L.Layer) => {
    const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
    const lvl = okresLevel[normalize(name)] ?? 0;
    const desc = lvl ? PRECIP_LEVELS[lvl as 1 | 2].label : translate(lang, "map.precip.none");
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

  return (
    <>
      {country === "SK" ? <MapAreaToggle area={area} onChange={setArea} /> : null}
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
        {config.persistence && (
          <span className="rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 text-muted-foreground">
            {t("map.precip.persistenceOn")}
          </span>
        )}
      </div>
      <div className={`relative w-full overflow-hidden rounded-xl border border-border bg-map-surface ${mapAspectClass(area)}`}>
        <MapContainer
          center={conf.center}
          zoom={7}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          zoomControl={false}
          attributionControl={false}
          dragging={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          touchZoom={false}
          boxZoom={false}
          keyboard={false}
          zoomSnap={0.1}
        >
          {geo ? (
            <>
              <FitArea geo={geo} area={area} />
              <GeoJSON
                key={`precip-${grid?.time ?? 0}`}
                data={geo}
                style={styleFn}
                onEachFeature={onEach}
              />
            </>
          ) : null}

          <PrecipRaster grid={grid} analysis={regionAnalysis ?? analysis} />
          <RegionBackdrop area={area} />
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
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {([1, 2] as const).map((lvl) => (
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
        ))}
        <button
          type="button"
          onClick={load}
          className="ml-auto flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> {t("common.refresh")}
        </button>
      </div>

      {cells.length ? (
        <div className="mt-3 rounded-lg border border-sky-400/40 bg-sky-400/5 px-3 py-2 text-xs">
          <div className="mb-1.5 font-medium text-foreground/90">{t("map.precip.areas")}</div>
          <ul className="space-y-1">
            {cells.slice(0, 8).map((cell) => (
              <li key={cell.id} className="text-muted-foreground">
                <span className="font-medium text-sky-200">{cell.label}</span> ·{" "}
                {PRECIP_LEVELS[cell.maxLevel].label} ·{" "}
                {cell.bearing != null ? (
                  <>
                    {t("map.precip.movingTo")} <span className="text-foreground">{compassLabel(cell.bearing)}</span>
                  </>
                ) : (
                  t("map.precip.directionUnknown")
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-3 flex justify-center">
        <PrecipImageExport
          cells={cells}
          okresy={analysis?.okresy ?? []}
          frameTime={grid?.time ?? Date.now()}
          country={country}
        />
      </div>

      <div className="mt-3 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-xs">
        {analysis?.okresy.length ? (
          <>
            <div className="mb-1.5 font-medium text-foreground/90">{t("map.precip.byDistrict")}</div>
            <div className="flex flex-wrap gap-1.5">
              {analysis.okresy.map((o) => (
                <span
                  key={o.name}
                  className="rounded-full border px-2 py-0.5"
                  style={{
                    borderColor: `${PRECIP_LEVELS[o.maxLevel].color}80`,
                    color: PRECIP_LEVELS[o.maxLevel].color,
                  }}
                >
                  {o.name}
                </span>
              ))}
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
    </>
  );
}
