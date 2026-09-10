import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, ImageOverlay, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2, RefreshCw, Radar as RadarIcon } from "lucide-react";
import MapTimeline from "@/components/MapTimeline";
import EuroRadarImageExport from "@/components/EuroRadarImageExport";
import { OPERA_VIEW_BOUNDS } from "@/lib/euro-radar-bounds";
import type { ViewBounds } from "@/lib/euro-radar-image";
import { useT } from "@/i18n";

type Frame = { file: string; time: string };

const RADAR_BOUNDS: [[number, number], [number, number]] = [
  [OPERA_VIEW_BOUNDS.south, OPERA_VIEW_BOUNDS.west],
  [OPERA_VIEW_BOUNDS.north, OPERA_VIEW_BOUNDS.east],
];

const imgUrl = (file: string) => `/api/public/radar/opera/image?f=${encodeURIComponent(file)}`;

/** Počiatočný pohľad: celý európsky výrez, ďalej sa dá voľne približovať. */
function FitEurope() {
  const map = useMap();
  useEffect(() => {
    const bounds = L.latLngBounds([36, -13], [69, 34]);
    map.fitBounds(bounds, { padding: [4, 4] });
    map.setMaxBounds(L.latLngBounds(RADAR_BOUNDS).pad(0.1));
  }, [map]);
  return null;
}



/** Sleduje aktuálny výrez mapy, aby export stiahol presne to, čo je priblížené. */
function ViewWatcher({ onView }: { onView: (v: ViewBounds) => void }) {
  const map = useMap();
  const report = () => {
    const b = map.getBounds();
    onView({
      south: b.getSouth(),
      west: b.getWest(),
      north: b.getNorth(),
      east: b.getEast(),
    });
  };
  useMapEvents({ moveend: report, zoomend: report, load: report });
  useEffect(() => {
    report();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);
  return null;
}

/** Celoeurópsky radar OPERA – animovaný prekryv na mape Európy. */
export default function EuroRadarMap() {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(0);
  const [view, setView] = useState<ViewBounds | undefined>(undefined);

  useEffect(() => {
    let cancel = false;
    fetch("/data/europe-countries.geojson")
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
    fetch("/api/public/radar/opera/frames")
      .then((r) => r.json() as Promise<{ frames?: Frame[] }>)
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
    const timer = window.setInterval(load, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      img.src = imgUrl(f.file);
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
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
          ) : (
            <RadarIcon className="h-3.5 w-3.5 text-sky-400" />
          )}
          {failed
            ? t("map.radar.dataUnavailable")
            : `${t("map.radar.operaMosaic")}${label ? ` · ${label}` : ""}`}
        </span>
        <button
          type="button"
          onClick={load}
          className="ml-auto flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> {t("common.refresh")}
        </button>
      </div>

      <div className="relative h-[62dvh] w-full overflow-hidden rounded-xl border border-border bg-map-surface sm:h-[70dvh]">
        <MapContainer
          center={[50, 14]}
          zoom={4}
          minZoom={3}
          maxZoom={9}
          zoomSnap={0.25}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          attributionControl={false}
          scrollWheelZoom
        >
          <FitEurope />
          <ViewWatcher onView={setView} />
          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
            attribution="&copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors"
            zIndex={100}
          />

          {frames.map((f, i) => (
            <ImageOverlay
              key={f.file}
              url={imgUrl(f.file)}
              bounds={RADAR_BOUNDS}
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
              style={() => ({ color: "rgba(255,255,255,0.5)", weight: 1, fill: false })}
            />
          ) : null}

          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
            zIndex={650}
          />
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
        <EuroRadarImageExport view={view} />
      </div>
    </>
  );
}
