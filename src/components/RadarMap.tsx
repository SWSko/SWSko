import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, LayerGroup, WMSTileLayer, CircleMarker, Tooltip } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Play, Pause, StepBack, StepForward, Cloud } from "lucide-react";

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
/** Pevný výrez Slovenska – mapa sa nedá posúvať mimo neho */
const SLOVAKIA_BOUNDS = L.latLngBounds([47.68, 16.75], [49.65, 22.62]);
/** Krajské mestá – jediné popisy na mape */
const KRAJSKE_MESTA: { name: string; pos: [number, number] }[] = [
  { name: "Bratislava", pos: [48.1486, 17.1077] },
  { name: "Trnava", pos: [48.3774, 17.5883] },
  { name: "Nitra", pos: [48.3069, 18.0864] },
  { name: "Trenčín", pos: [48.8945, 18.0444] },
  { name: "Žilina", pos: [49.2231, 18.7394] },
  { name: "Banská Bystrica", pos: [48.7364, 19.1462] },
  { name: "Košice", pos: [48.7164, 21.2611] },
  { name: "Prešov", pos: [48.9985, 21.2339] },
];
const COLOR_SCHEME = 2; // Universal Blue-Green-Red
/** RainViewer má radarové dlaždice natívne po zoom 8 — vyššie ich Leaflet doťahuje škálovaním */
const RADAR_MAX_NATIVE_ZOOM = 8;

export default function RadarMap() {
  const [host, setHost] = useState<string>("");
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [clouds, setClouds] = useState(true);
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
        zoom={8}
        minZoom={8}
        maxZoom={12}
        maxBounds={SLOVAKIA_BOUNDS}
        maxBoundsViscosity={1}
        dragging={false}
        touchZoom
        doubleClickZoom
        scrollWheelZoom
        style={{ height: "70vh", minHeight: 500, width: "100%", borderRadius: 12 }}
      >
        <TileLayer
          attribution="&copy; Esri"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}"
          maxNativeZoom={13}
        />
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
        {KRAJSKE_MESTA.map((m) => (
          <CircleMarker
            key={m.name}
            center={m.pos}
            radius={3}
            pathOptions={{ color: "#111", weight: 1, fillColor: "#fff", fillOpacity: 1 }}
            interactive={false}
          >
            <Tooltip permanent direction="right" offset={[6, 0]} className="sws-city-label">
              {m.name}
            </Tooltip>
          </CircleMarker>
        ))}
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