import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, LayerGroup, WMSTileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Play, Pause, StepBack, StepForward, Cloud, Mountain } from "lucide-react";

// Fix default icon
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: string })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

type Frame = { path: string; time: number };
type ApiResp = {
  host: string;
  radar: { past: Frame[]; nowcast: Frame[] };
};

const SLOVAKIA_CENTER: [number, number] = [48.7, 19.7];
const COLOR_SCHEME = 2; // Universal Blue-Green-Red
/** RainViewer má radarové dlaždice natívne po zoom 8 — vyššie ich Leaflet doťahuje škálovaním */
const RADAR_MAX_NATIVE_ZOOM = 8;

export default function RadarMap() {
  const [host, setHost] = useState<string>("");
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [clouds, setClouds] = useState(true);
  const [terrain, setTerrain] = useState(true);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("https://api.rainviewer.com/public/weather-maps.json")
      .then((r) => r.json() as Promise<ApiResp>)
      .then((data) => {
        if (cancelled) return;
        // posledné ~4 snímky (cca 40 minút histórie)
        const cutoff = Date.now() / 1000 - 45 * 60;
        let past = data.radar.past.filter((f) => f.time >= cutoff);
        if (past.length < 4) past = data.radar.past.slice(-4);
        if (past.length > 4) past = past.slice(-4);
        setHost(data.host);
        setFrames(past);
        setIndex(past.length - 1);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!playing || frames.length === 0) return;
    timerRef.current = window.setInterval(() => {
      setIndex((i) => (i + 1) % frames.length);
    }, 600);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [playing, frames.length]);

  const current = frames[index];
  const label = useMemo(() => {
    if (!current) return "";
    return new Date(current.time * 1000).toLocaleTimeString("sk-SK", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [current]);

  return (
    <div className="relative">
      <MapContainer
        center={SLOVAKIA_CENTER}
        zoom={7}
        maxZoom={12}
        scrollWheelZoom
        style={{ height: "70vh", minHeight: 500, width: "100%", borderRadius: 12 }}
      >
        {terrain ? (
          <TileLayer
            attribution='&copy; <a href="https://opentopomap.org">OpenTopoMap</a> &middot; <a href="https://openstreetmap.org">OSM</a>'
            url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
            maxNativeZoom={16}
          />
        ) : (
          <TileLayer
            attribution='&copy; <a href="https://carto.com/">Carto</a> &middot; <a href="https://openstreetmap.org">OSM</a>'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          />
        )}
        {clouds && (
          <WMSTileLayer
            url="https://view.eumetsat.int/geoserver/wms"
            layers="mtg_fd:rgb_geocolour"
            format="image/png"
            transparent
            opacity={0.45}
            zIndex={350}
            attribution="&copy; EUMETSAT"
          />
        )}
        {host && (
          <LayerGroup>
            {frames.map((f, i) => (
              <TileLayer
                key={f.path}
                url={`${host}${f.path}/256/{z}/{x}/{y}/${COLOR_SCHEME}/1_1.png`}
                opacity={i === index ? 0.75 : 0}
                zIndex={400 + i}
                keepBuffer={8}
                maxNativeZoom={RADAR_MAX_NATIVE_ZOOM}
                updateWhenIdle={false}
              />
            ))}
          </LayerGroup>
        )}
        {!terrain && (
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png"
            zIndex={650}
          />
        )}
      </MapContainer>

      <div className="pointer-events-none absolute right-3 top-3 z-[500] flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setClouds((c) => !c)}
          aria-pressed={clouds}
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur ${
            clouds
              ? "bg-primary text-primary-foreground"
              : "bg-background/80 text-muted-foreground"
          }`}
        >
          <Cloud className="h-3.5 w-3.5" />
          Oblačnosť
        </button>
        <button
          type="button"
          onClick={() => setTerrain((t) => !t)}
          aria-pressed={terrain}
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur ${
            terrain
              ? "bg-primary text-primary-foreground"
              : "bg-background/80 text-muted-foreground"
          }`}
        >
          <Mountain className="h-3.5 w-3.5" />
          Orografia
        </button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-[500] flex justify-center">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-2 shadow-lg backdrop-blur">
          <button
            type="button"
            aria-label="Predchádzajúci"
            onClick={() => {
              setPlaying(false);
              setIndex((i) => (i - 1 + frames.length) % frames.length);
            }}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <StepBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={playing ? "Pauza" : "Prehrať"}
            onClick={() => setPlaying((p) => !p)}
            className="rounded-md bg-primary p-1.5 text-primary-foreground hover:bg-primary/90"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            aria-label="Ďalší"
            onClick={() => {
              setPlaying(false);
              setIndex((i) => (i + 1) % frames.length);
            }}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <StepForward className="h-4 w-4" />
          </button>
          <span className="ml-2 min-w-[3.5rem] text-center text-xs font-medium tabular-nums text-foreground">
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}