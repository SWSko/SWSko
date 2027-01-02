import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GeoJSON, MapContainer, Marker, Pane, Popup, useMap, useMapEvent } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ChevronLeft, ChevronRight, ImageDown, Film, Loader2, Pause, Play } from "lucide-react";
import { MapAction, MapActionBar } from "@/components/MapActions";
import MapFullscreen from "@/components/MapFullscreen";
import PrecipMapBounds from "@/components/PrecipMapBounds";
import { RainLegend } from "@/components/RainLegend";
import { SocialDialog } from "@/components/SocialDownloads";
import { Button } from "@/components/ui/button";
import { useRainAnalysis, type RainDay } from "@/hooks/useRainAnalysis";
import { mapAspectClass } from "@/lib/map-area";
import {
  dayPeaks,
  fmtRain,
  gaugeTotalAt,
  HOUR,
  RAIN_HOURS,
  peaksTitle,
  rainTotalAt,
  type RainGauge,
} from "@/lib/rain-analysis";
import { paintRain, rainAt, RAIN_BOUNDS, RAIN_GRID, toCell } from "@/lib/rain-grid";
import { loadRainBorders } from "@/lib/rain-borders";
import { rainClock, rainMoment } from "@/lib/rain-time";
import { okresFinder } from "@/lib/weather-story";

const BOUNDS: L.LatLngBoundsExpression = [
  [RAIN_BOUNDS.south, RAIN_BOUNDS.west],
  [RAIN_BOUNDS.north, RAIN_BOUNDS.east],
];

const line = (weight: number, opacity: number) => ({
  color: "#0b1220",
  weight,
  opacity,
  fill: false,
});
const LINE = { district: line(0.7, 0.35), neighbour: line(1.1, 0.7), outline: line(2, 0.95) };

/** Plátno s farebnými plochami; pri posune času sa len prekreslí. */
function RainOverlay({ values }: { values: Float32Array }) {
  const map = useMap();
  const canvas = useRef<HTMLCanvasElement | null>(null);
  canvas.current ??= document.createElement("canvas");
  useEffect(() => {
    // prekryv s vlastným prvkom vie Leaflet len cez svgOverlay, na type prvku mu nezáleží
    const layer = L.svgOverlay(canvas.current as unknown as SVGElement, BOUNDS, {
      interactive: false,
    }).addTo(map);
    return () => void layer.remove();
  }, [map]);
  useEffect(() => paintRain(canvas.current!, values), [values]);
  return null;
}

/** Od tohto priblíženia sa namiesto najvyšších úhrnov ukážu všetky namerané hodnoty. */
const GAUGE_ZOOM = 9;
const chip = (text: string, background: string, color: string) =>
  L.divIcon({
    className: "sws-bare-icon",
    html: `<span style="display:grid;place-items:center;height:20px;border-radius:10px;background:${background};color:${color};font:700 12px system-ui;box-shadow:0 0 0 1px #0b1422">${text}</span>`,
    iconSize: [34, 20],
    iconAnchor: [17, 10],
  });

/** Namerané úhrny vo výreze; blízke stanice sa vynechajú, aby sa čísla neprekrývali. */
function Gauges({
  day,
  hour,
  onZoom,
}: {
  day: RainDay;
  hour: number;
  onZoom: (z: number) => void;
}) {
  const map = useMap();
  const [shown, setShown] = useState<RainGauge[]>([]);
  const update = useCallback(() => {
    onZoom(map.getZoom());
    if (map.getZoom() < GAUGE_ZOOM) return setShown([]);
    const view = map.getBounds().pad(0.1);
    const placed: L.Point[] = [];
    setShown(
      day.gauges.filter((g) => {
        if (!view.contains([g.lat, g.lon])) return false;
        const p = map.latLngToLayerPoint([g.lat, g.lon]);
        if (placed.some((q) => Math.abs(p.x - q.x) < 38 && Math.abs(p.y - q.y) < 22)) return false;
        placed.push(p);
        return true;
      }),
    );
  }, [map, day, onZoom]);
  useEffect(update, [update]);
  useMapEvent("moveend", update);
  return shown.map((g) => {
    const text = fmtRain(gaugeTotalAt(g, hour));
    return (
      <Marker
        key={`${g.lat}-${g.lon}-${text}`}
        position={[g.lat, g.lon]}
        interactive={false}
        icon={chip(text, "#ffffff", "#0b1422")}
      />
    );
  });
}

type Spot = { lat: number; lon: number };
function Probe({
  values,
  okres,
}: {
  values: Float32Array;
  okres: (lat: number, lon: number) => string;
}) {
  const [spot, setSpot] = useState<Spot | null>(null);
  useMapEvent("click", (e) => setSpot({ lat: e.latlng.lat, lon: e.latlng.lng }));
  if (!spot) return null;
  const [x, y] = toCell(spot.lat, spot.lon);
  if (x < 0 || y < 0 || x > RAIN_GRID.cols || y > RAIN_GRID.rows) return null;
  const name = okres(spot.lat, spot.lon);
  return (
    <Popup
      position={[spot.lat, spot.lon]}
      className="sws-temp-popup"
      eventHandlers={{ remove: () => setSpot(null) }}
    >
      <strong className="block text-base tabular-nums">{fmtRain(rainAt(values, x, y))} mm</strong>
      <span>{name ? `okres ${name}` : "mimo Slovenska"}</span>
    </Popup>
  );
}

/** Mapa úhrnu zrážok za 24 hodín, ktorý postupne narastá. */
export default function RainAnalysisMap() {
  const { data, error, isFetching, progress, refetch } = useRainAnalysis();
  const { data: geo } = useQuery({
    queryKey: ["geo", "rain-borders"],
    queryFn: loadRainBorders,
    staleTime: Infinity,
  });
  const [hour, setHour] = useState(RAIN_HOURS);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(7);
  const zoomed = zoom >= GAUGE_ZOOM;
  const [share, setShare] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setHour((h) => Math.min(RAIN_HOURS, h + 0.5)), 180);
    return () => clearInterval(timer);
  }, [playing]);
  useEffect(() => {
    if (playing && hour >= RAIN_HOURS) setPlaying(false);
  }, [playing, hour]);

  const okres = useMemo(() => (geo ? okresFinder(geo.districts) : () => ""), [geo]);
  const values = useMemo(() => (data ? rainTotalAt(data, hour) : null), [data, hour]);
  const peaks = useMemo(
    () => (data && values ? dayPeaks(data, hour, values, okres) : []),
    [data, hour, values, okres],
  );
  const jump = (h: number) => {
    setPlaying(false);
    setHour(Math.min(RAIN_HOURS, Math.max(1, h)));
  };
  const toggle = () => {
    if (!playing && hour >= RAIN_HOURS) setHour(0.5);
    setPlaying(!playing);
  };

  return (
    <>
      <div
        className={`relative w-full overflow-hidden rounded-xl bg-muted/40 ${mapAspectClass("sk")}`}
      >
        <MapContainer
          zoomSnap={0.25}
          center={[48.7, 19.7]}
          zoom={7}
          minZoom={6}
          maxZoom={11}
          maxBounds={BOUNDS}
          style={{ height: "100%", width: "100%", background: "transparent" }}
          attributionControl={false}
        >
          {geo && <PrecipMapBounds data={geo.districts} />}
          {values && <RainOverlay values={values} />}
          <Pane name="rain-lines" style={{ zIndex: 450, pointerEvents: "none" }}>
            {geo && (
              <>
                <GeoJSON data={geo.districts} interactive={false} style={LINE.district} />
                <GeoJSON data={geo.neighbours} interactive={false} style={LINE.neighbour} />
                <GeoJSON data={geo.outline} interactive={false} style={LINE.outline} />
              </>
            )}
          </Pane>
          {data?.measured && <Gauges day={data} hour={hour} onZoom={setZoom} />}
          {!zoomed &&
            peaks.map((p) => (
              <Marker
                key={`${p.lat}-${p.lon}-${fmtRain(p.mm)}`}
                position={[p.lat, p.lon]}
                interactive={false}
                icon={chip(fmtRain(p.mm), "#0b1422", "#ffffff")}
              />
            ))}
          {values && <Probe values={values} okres={okres} />}
          <MapFullscreen />
        </MapContainer>
        {!data && (
          <div
            role="status"
            className="absolute inset-0 z-[1000] grid place-items-center bg-background/70 p-4 text-center text-sm"
          >
            {error && !isFetching ? (
              <div>
                <p>{error.message}</p>
                <Button variant="outline" className="mt-3" onClick={() => void refetch()}>
                  Skúsiť znova
                </Button>
              </div>
            ) : (
              <p className="flex items-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden />
                Načítavam zrážky{progress ? `: ${progress} / ${RAIN_HOURS} hodín` : "…"}
              </p>
            )}
          </div>
        )}
      </div>

      {data && (
        <Timeline day={data} hour={hour} playing={playing} onJump={jump} onToggle={toggle} />
      )}
      <RainLegend />
      {data?.measured !== false && (
        <p className="mt-1 text-xs text-muted-foreground">
          {zoomed
            ? "Biele čísla sú úhrny namerané zrážkomermi, farba je odhad."
            : "Priblíž si mapu a uvidíš hodnoty namerané zrážkomermi."}
        </p>
      )}
      <MapActionBar>
        <MapAction
          label="Stiahnuť obrázok"
          icon={ImageDown}
          disabled={!data}
          onSelect={() => setShare(true)}
        />
        <MapAction
          label="Vytvoriť video"
          icon={Film}
          order={1}
          disabled={!data}
          onSelect={() => setShare(true)}
        />
      </MapActionBar>
      {data && share && <RainShare day={data} onClose={() => setShare(false)} />}

      {data && peaks.length > 0 && (
        <section className="mt-4 text-sm">
          <h2 className="font-semibold">{peaksTitle(data)}</h2>
          <ol className="mt-1.5 grid gap-x-8 gap-y-1 sm:grid-cols-2">
            {peaks.map((p) => (
              <li key={`${p.lat}-${p.lon}`} className="flex justify-between gap-3">
                <span className="text-muted-foreground">okres {p.okres}</span>
                <b className="tabular-nums">{fmtRain(p.mm)} mm</b>
              </li>
            ))}
          </ol>
        </section>
      )}
      {data && data.missing.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          Radar chýba pre {data.missing.length} z {RAIN_HOURS} hodín (
          {data.missing.map((end) => `${rainClock(end - HOUR)} – ${rainClock(end)}`).join(", ")}),
          tam úhrn stojí len na zrážkomeroch.
        </p>
      )}
    </>
  );
}

function Timeline({
  day,
  hour,
  playing,
  onJump,
  onToggle,
}: {
  day: RainDay;
  hour: number;
  playing: boolean;
  onJump: (hour: number) => void;
  onToggle: () => void;
}) {
  const now = day.from + hour * HOUR;
  const arrow =
    "grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ring";
  return (
    <div className="mt-3">
      <p className="text-sm tabular-nums text-muted-foreground">
        Úhrn od {rainMoment(day.from)} do{" "}
        <b className="font-semibold text-foreground">{rainMoment(now)}</b>
        {" · "}
        {Math.ceil(hour)} h
      </p>
      <div className="mt-1 flex items-start gap-2">
        <button
          type="button"
          onClick={onToggle}
          aria-label={playing ? "Zastaviť" : "Prehrať"}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {playing ? (
            <Pause className="h-4 w-4" aria-hidden />
          ) : (
            <Play className="ml-0.5 h-4 w-4" aria-hidden />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <input
            type="range"
            min={0}
            max={RAIN_HOURS}
            step={playing ? 0.5 : 1}
            value={hour}
            onChange={(e) => onJump(Number(e.target.value))}
            aria-label="Koniec obdobia"
            aria-valuetext={`do ${rainMoment(now)}`}
            className="m-0 block h-9 w-full cursor-pointer accent-primary"
          />
          <div
            className="relative mx-2 h-4 text-[11px] tabular-nums text-muted-foreground"
            aria-hidden
          >
            {[0, 6, 12, 18, 24].map((h) => (
              <span
                key={h}
                className="absolute -translate-x-1/2"
                style={{ left: `${(h / RAIN_HOURS) * 100}%` }}
              >
                {rainClock(day.from + h * HOUR)}
              </span>
            ))}
          </div>
        </div>
        <div className="flex">
          <button
            type="button"
            className={arrow}
            aria-label="O hodinu späť"
            disabled={hour <= 1}
            onClick={() => onJump(Math.ceil(hour) - 1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            className={arrow}
            aria-label="O hodinu ďalej"
            disabled={hour >= RAIN_HOURS}
            onClick={() => onJump(Math.floor(hour) + 1)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

function RainShare({ day, onClose }: { day: RainDay; onClose: () => void }) {
  return (
    <SocialDialog
      title="Úhrn zrážok za 24 hodín"
      description="Obrázok ukazuje celý úhrn, vo videu zrážky postupne pribúdajú."
      onClose={onClose}
      source={day}
      file={`sws-uhrn-zrazok-${new Date(day.to).toISOString().slice(0, 13).replace(/\D/g, "")}`}
      image={async (format) => (await import("@/lib/rain-share")).renderRainImage(day, format)}
      video={async (format, signal, onProgress) =>
        (await import("@/lib/rain-share")).renderRainVideo(day, format, signal, onProgress)
      }
    />
  );
}
