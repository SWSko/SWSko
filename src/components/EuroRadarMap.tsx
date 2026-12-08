import MapFullscreen from "@/components/MapFullscreen";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, ImageOverlay, TileLayer, Pane, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Loader2, RefreshCw, Radar as RadarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import EuropePressureLayer from "@/components/EuropePressureLayer";
import type { SynopticData } from "@/lib/synoptic";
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
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(0);
  const [view, setView] = useState<ViewBounds | undefined>(undefined);


  const [radarOn, setRadarOn] = useState(true);
  const [pressureOn, setPressureOn] = useState(false);
  const [frontsOn, setFrontsOn] = useState(false);
  const [synoptic, setSynoptic] = useState<SynopticData | null>(null);
  const [synopticIndex, setSynopticIndex] = useState(0);
  const [synopticLoading, setSynopticLoading] = useState(false);
  const [synopticFailed, setSynopticFailed] = useState(false);
  const frame = synoptic?.frames[synopticIndex] ?? null;
  const stale = !!synoptic && (Date.now() - Date.parse(synoptic.generatedAt) > 3 * 60 * 60_000 || !!frame && Date.parse(frame.validTime) < Date.now() - 90 * 60_000);
  useEffect(() => {
    if (!pressureOn && !frontsOn) return;
    const controller = new AbortController();
    const loadPressure = async () => {
      setSynopticLoading(true);
      try {
        const response = await fetch("/api/public/weather/synoptic?domain=europe", { signal: controller.signal });
        if (!response.ok) throw new Error("Unavailable");
        const data = await response.json() as SynopticData;
        if (!data.frames?.length) throw new Error("Empty");
        setSynoptic(data); setSynopticFailed(false);
      } catch { if (!controller.signal.aborted) setSynopticFailed(true); }
      finally { if (!controller.signal.aborted) setSynopticLoading(false); }
    };
    void loadPressure();
    const timer = window.setInterval(() => void loadPressure(), 30 * 60_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [pressureOn, frontsOn]);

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
      <div className="mb-3 flex flex-wrap items-center gap-2" aria-label={t("map.europe.layers")}>
        <span className="mr-auto text-xs text-muted-foreground">{t("map.europe.satellite")}</span>
        <Button size="sm" variant={radarOn ? "default" : "outline"} aria-pressed={radarOn} onClick={() => setRadarOn(!radarOn)}>{t("map.europe.radar")}</Button>
        <Button size="sm" variant={pressureOn ? "default" : "outline"} aria-pressed={pressureOn} onClick={() => setPressureOn(!pressureOn)}>{t("map.layer.pressure")}</Button>
        <Button size="sm" variant={frontsOn ? "default" : "outline"} aria-pressed={frontsOn} onClick={() => setFrontsOn(!frontsOn)}>{t("map.layer.fronts")}</Button>
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/60 px-3 py-1.5 font-medium text-foreground">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          ) : (
            <RadarIcon className="h-3.5 w-3.5 text-primary" />
          )}
          {failed
            ? t("map.radar.dataUnavailable")
            : `${t("map.radar.operaMosaic")}${label ? ` · ${label}` : ""}`}
        </span>
        <Button
          type="button"
          onClick={load}
          className="ml-auto flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> {t("common.refresh")}
        </Button>
      </div>

      <div className="relative h-[62dvh] w-full overflow-hidden rounded-xl border border-border bg-map-surface sm:h-[70dvh]">
        <MapContainer
          center={[50, 14]}
          zoom={4}
          minZoom={3}
          maxZoom={15}
          zoomSnap={0.25}
          style={{ height: "100%", width: "100%", background: "var(--map-surface)" }}
          attributionControl
          scrollWheelZoom
        >
          <FitEurope />
          <ViewWatcher onView={setView} />
          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution='Powered by <a href="https://www.esri.com">Esri</a> | Esri, Vantor, Earthstar Geographics, GIS User Community'
            maxNativeZoom={19}
            maxZoom={15}
            zIndex={100}
          />

          {frames.map((f, i) => (
            <ImageOverlay
              key={f.file}
              url={imgUrl(f.file)}
              bounds={RADAR_BOUNDS}
              opacity={radarOn && i === index ? 0.9 : 0}
              zIndex={400 + i}
              className="radar-overlay-vivid"
            />
          ))}

          <Pane name="synoptic" style={{ zIndex: 620 }}>
            {pressureOn && frame ? <EuropePressureLayer frame={frame} /> : null}
          </Pane>
          {/* Ostré hranice štátov a názvy miest nad radarom – priehľadná Esri referenčná vrstva. */}
          <TileLayer
            url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
            attribution="Esri, HERE, Garmin"
            zIndex={650}
            maxZoom={15}
          />
          <MapFullscreen />
        </MapContainer>
      </div>

      {(pressureOn || frontsOn) && <div className="mt-3 space-y-2 text-xs">
        {synopticLoading && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />{t("map.synoptic.loading")}</p>}
        {synopticFailed && !synoptic && <p role="status" className="text-destructive">{t("map.synoptic.unavailable")}</p>}
        {synoptic && <>
          <div className="flex flex-wrap gap-1" aria-label={t("map.europe.pressureTime")}>
            {synoptic.frames.map((f, i) => <Button key={f.validTime} size="sm" variant={i === synopticIndex ? "default" : "outline"} aria-pressed={i === synopticIndex} onClick={() => setSynopticIndex(i)}>{i === 0 ? t("map.synoptic.now") : `+${f.offsetHours} h`}</Button>)}
          </div>
          <p className="text-muted-foreground">{t("map.synoptic.valid")} {frame ? new Date(frame.validTime).toLocaleString("sk-SK", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""} · DWD ICON / Open-Meteo · 2°</p>
          {stale && <p role="status" className="text-destructive">{t("map.europe.stale")}</p>}
        </>}
        {frontsOn && <p role="status" className="text-muted-foreground">{t("map.europe.frontsUnavailable")}</p>}
      </div>}
      {radarOn && <MapTimeline
        frames={times}
        index={index}
        onIndex={setIndex}
        loading={loading || (frames.length > 0 && ready < frames.length)}
        holdLastMs={1200}
      />}
      {frames.length > 0 && ready < frames.length ? (
        <p className="mt-1 text-center text-[11px] text-muted-foreground">
          {t("map.radar.preparingAnimation")} {ready}/{frames.length}
        </p>
      ) : null}

      <div className="mt-3 flex justify-center">
        <EuroRadarImageExport view={view} options={{ radar: radarOn, radarFrame: frames[index] ?? null, pressure: pressureOn, fronts: frontsOn, synopticFrame: frame, stale }} />
      </div>
    </>
  );
}
