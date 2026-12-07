import MapFullscreen from "@/components/MapFullscreen";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, ImageOverlay, Pane, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2, RefreshCw, Radar as RadarIcon } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import MapTimeline from "@/components/MapTimeline";
import RadarImageExport from "@/components/RadarImageExport";
import { RADAR_REGION_BOUNDS, SHMU_BOUNDS, type RadarArea } from "@/lib/radar-image";
import { useT } from "@/i18n";

type ShmuFrame = { file: string; time: string };

const SHMU_LATLNG_BOUNDS: L.LatLngBoundsExpression = [
  [SHMU_BOUNDS.south, SHMU_BOUNDS.west],
  [SHMU_BOUNDS.north, SHMU_BOUNDS.east],
];

const REGION_LATLNG_BOUNDS = L.latLngBounds(
  [RADAR_REGION_BOUNDS.south, RADAR_REGION_BOUNDS.west],
  [RADAR_REGION_BOUNDS.north, RADAR_REGION_BOUNDS.east],
);

const AREA_KEY = "sws-radar-area";

function FitToBounds({ data, area }: { data: FeatureCollection; area: RadarArea }) {
  const map = useMap();
  useEffect(() => {
    const bounds = area === "region" ? REGION_LATLNG_BOUNDS : L.geoJSON(data).getBounds();
    map.setMaxBounds(undefined as unknown as L.LatLngBoundsExpression);
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.08));
  }, [data, map, area]);
  return null;
}

/** Radar SHMÚ na našej statickej mape okresov (rovnaký vzhľad ako blesky/vietor/hlásenia). */
export default function RadarStaticMap() {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [frames, setFrames] = useState<ShmuFrame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(0);
  const [area, setAreaState] = useState<RadarArea>("sk");

  // zapamätaný výrez (Slovensko / Slovensko a okolie)
  useEffect(() => {
    try {
      if (localStorage.getItem(AREA_KEY) === "region") setAreaState("region");
    } catch {
      /* súkromný režim */
    }
  }, []);
  const setArea = (next: RadarArea) => {
    setAreaState(next);
    try {
      localStorage.setItem(AREA_KEY, next);
    } catch {
      /* súkromný režim */
    }
  };

  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);

  const load = () => {
    setLoading(true);
    fetch("/api/public/radar/shmu/frames")
      .then((r) => r.json() as Promise<{ frames?: ShmuFrame[] }>)
      .then((d) => {
        const list = (d.frames ?? []).slice(-12);
        if (!list.length) {
          setFailed(true);
          return;
        }
        setFailed(false);
        setFrames(list);
        setIndex(list.length - 1);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const t = window.setInterval(load, 5 * 60 * 1000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Predné načítanie všetkých snímkov, aby bola animácia plynulá
  useEffect(() => {
    if (!frames.length) return;
    let cancel = false;
    setReady(0);
    let done = 0;
    for (const f of frames) {
      const img = new Image();
      img.onload = img.onerror = () => {
        done += 1;
        if (!cancel) setReady(done);
      };
      img.src = `/api/public/radar/shmu/image?f=${encodeURIComponent(f.file)}`;
    }
    return () => {
      cancel = true;
    };
  }, [frames]);


  const times = useMemo(() => frames.map((f) => new Date(f.time).getTime()), [frames]);
  const activeTime = times.length ? times[Math.min(index, times.length - 1)] : null;
  const label = activeTime
    ? new Date(activeTime).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <>
      <div className="mb-2 inline-flex rounded-lg border border-border/70 bg-card/60 p-0.5 text-xs" role="group" aria-label="Výrez radaru">
        {(
          [
            ["sk", "Slovensko"],
            ["region", "Slovensko a okolie"],
          ] as const
        ).map(([value, text]) => (
          <button
            key={value}
            type="button"
            aria-pressed={area === value}
            onClick={() => setArea(value)}
            className={`rounded-md px-3 py-1 font-medium transition-colors ${
              area === value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {text}
          </button>
        ))}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
          ) : (
            <RadarIcon className="h-3.5 w-3.5 text-sky-400" />
          )}
          {failed ? t("map.radar.dataUnavailable") : `${t("map.radar.shmuMosaic")}${label ? ` · ${label}` : ""}`}
        </span>
        <button
          type="button"
          onClick={load}
          className="ml-auto flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> {t("common.refresh")}
        </button>
      </div>

      <div className="relative w-full overflow-hidden rounded-xl border border-border bg-map-surface aspect-[4/3] sm:aspect-[2/1]">
        <MapContainer
          center={[48.7, 19.7]}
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
              <FitToBounds data={geo} area={area} />
              <GeoJSON data={geo} style={() => ({ ...DISTRICT_BASE_STYLE })} />
            </>
          ) : null}

          {frames.map((f, i) => (
            <ImageOverlay
              key={f.file}
              url={`/api/public/radar/shmu/image?f=${encodeURIComponent(f.file)}`}
              bounds={SHMU_LATLNG_BOUNDS}
              opacity={i === index ? 1 : 0}
              zIndex={400 + i}
              className="radar-overlay-vivid"
            />
          ))}

          {geo ? (
            <GeoJSON
              key="outline"
              data={geo}
              interactive={false}
              style={() => ({
                color: "var(--district-stroke)",
                weight: 1,
                fill: false,
              })}
            />
          ) : null}
          {area === "region" ? (
            // hranice štátov a názvy miest v okolí
            <Pane name="radar-labels" style={{ zIndex: 640, pointerEvents: "none" }}>
              <TileLayer
                url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
                attribution="Esri, HERE, Garmin"
                maxZoom={10}
              />
            </Pane>
          ) : null}
          <MapFullscreen />
        </MapContainer>
      </div>

      <MapTimeline
        frames={times}
        index={index}
        onIndex={setIndex}
        loading={loading || (frames.length > 0 && ready < frames.length)}
        holdLastMs={1200}
      />
      {frames.length > 0 && ready < frames.length ? (
        <p className="mt-1 text-center text-[11px] text-muted-foreground">
          {t("map.radar.preparingAnimation")} {ready}/{frames.length}
        </p>
      ) : null}

      <div className="mt-3 flex justify-center">
        <RadarImageExport area={area} />
      </div>
    </>
  );
}
