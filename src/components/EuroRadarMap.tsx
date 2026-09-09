import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, ImageOverlay, CircleMarker } from "react-leaflet";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2, RefreshCw, Radar as RadarIcon, Zap } from "lucide-react";
import MapTimeline from "@/components/MapTimeline";
import EuroRadarImageExport from "@/components/EuroRadarImageExport";
import { EURO_BOUNDS } from "@/lib/euro-radar-bounds";
import { useLightning } from "@/hooks/useLightning";

type Frame = { time: string };

const RADAR_BOUNDS: L.LatLngBoundsExpression = [
  [EURO_BOUNDS.south, EURO_BOUNDS.west],
  [EURO_BOUNDS.north, EURO_BOUNDS.east],
];

const EURO_LIGHTNING_BBOX = {
  minLat: EURO_BOUNDS.south,
  maxLat: EURO_BOUNDS.north,
  minLon: EURO_BOUNDS.west,
  maxLon: EURO_BOUNDS.east,
};

/** Mozaika radaru strednej Európy z otvorených dát národných meteoslužieb. */
export default function EuroRadarMap() {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(0);
  const [showLightning, setShowLightning] = useState(true);

  const strikes = useLightning(showLightning, false, undefined, undefined, EURO_LIGHTNING_BBOX);

  useEffect(() => {
    let cancel = false;
    fetch("/data/eu-countries.geojson")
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
    fetch("/api/public/radar/euro/frames")
      .then((r) => r.json() as Promise<{ frames?: Frame[] }>)
      .then((d) => {
        const list = (d.frames ?? []).slice(-6);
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
    const t = window.setInterval(load, 10 * 60 * 1000);
    return () => window.clearInterval(t);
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
      img.src = `/api/public/radar/euro/image?f=${encodeURIComponent(f.time)}`;
    }
    return () => {
      cancel = true;
    };
  }, [frames]);

  const times = useMemo(() => frames.map((f) => new Date(f.time).getTime()), [frames]);
  const activeIso = frames.length ? frames[Math.min(index, frames.length - 1)]!.time : undefined;
  const label = activeIso
    ? new Date(activeIso).toLocaleTimeString("sk-SK", {
        timeZone: "Europe/Bratislava",
        hour: "2-digit",
        minute: "2-digit",
      })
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
          {failed ? "Radarové dáta nedostupné" : `Mozaika SHMÚ · ČHMÚ · GeoSphere · DWD${label ? ` · ${label}` : ""}`}
        </span>
        <button
          type="button"
          onClick={() => setShowLightning((v) => !v)}
          className={`flex items-center gap-1.5 rounded-full border px-2 py-0.5 ${
            showLightning
              ? "border-amber-400/60 bg-amber-400/10 text-amber-300"
              : "border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          <Zap className="h-3 w-3" /> Blesky{showLightning && strikes.length ? ` (${strikes.length})` : ""}
        </button>
        <button
          type="button"
          onClick={load}
          className="ml-auto flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> Obnoviť
        </button>
      </div>

      <div className="relative w-full overflow-hidden rounded-xl border border-border bg-map-surface aspect-[4/3] sm:aspect-[3/2]">
        <MapContainer
          bounds={RADAR_BOUNDS}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          zoomControl={false}
          attributionControl={false}
          scrollWheelZoom
          zoomSnap={0.25}
          minZoom={4}
          maxZoom={9}
        >
          {geo ? (
            <GeoJSON
              data={geo}
              interactive={false}
              style={() => ({
                color: "rgba(148,180,220,0.35)",
                weight: 1,
                fillColor: "#0b1424",
                fillOpacity: 0.9,
              })}
            />
          ) : null}

          {frames.map((f, i) => (
            <ImageOverlay
              key={f.time}
              url={`/api/public/radar/euro/image?f=${encodeURIComponent(f.time)}`}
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
              style={() => ({ color: "rgba(255,255,255,0.55)", weight: 1.4, fill: false })}
            />
          ) : null}

          {showLightning
            ? strikes.map((s) => (
                <CircleMarker
                  key={s.id}
                  center={[s.lat, s.lon]}
                  radius={3}
                  pathOptions={{ color: "#f59e0b", fillColor: "#fbbf24", fillOpacity: 0.9, weight: 1 }}
                />
              ))
            : null}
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
          Pripravujem animáciu… {ready}/{frames.length}
        </p>
      ) : null}

      <div className="mt-3 flex justify-center">
        <EuroRadarImageExport
          time={activeIso}
          strikes={showLightning ? strikes.map((s) => ({ lat: s.lat, lon: s.lon, time: s.time })) : []}
        />
      </div>
    </>
  );
}
