import { useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  GeoJSON,
  Polyline,
  CircleMarker,
  ImageOverlay,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, LineChart, RotateCcw, ImageDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { SHMU_BOUNDS } from "@/lib/radar-image";
import { CHMI_RADAR_BOUNDS } from "@/lib/cz-radar-bounds";
import { getCrossSection } from "@/lib/cross-section.functions";
import {
  crossSectionFilename,
  drawCrossSection,
  renderCrossSectionImage,
  type CrossSectionRender,
} from "@/lib/cross-section-image";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type Country = "SK" | "CZ";
type Point = { lat: number; lon: number };

const CONF: Record<
  Country,
  {
    label: string;
    geo: string;
    center: [number, number];
    frames: string;
    image: string;
    bounds: L.LatLngBoundsExpression;
  }
> = {
  SK: {
    label: "Slovensko",
    geo: "/data/sk-districts.geojson",
    center: [48.7, 19.5],
    frames: "/api/public/radar/level/frames?c=SK&p=zmax",
    image: "/api/public/radar/level/image?c=SK&p=zmax&f=",
    bounds: [
      [SHMU_BOUNDS.south, SHMU_BOUNDS.west],
      [SHMU_BOUNDS.north, SHMU_BOUNDS.east],
    ],
  },
  CZ: {
    label: "Česko",
    geo: "/data/cz-districts.geojson",
    center: [49.8, 15.4],
    frames: "/api/public/radar/level/frames?c=CZ&p=zmax",
    image: "/api/public/radar/level/image?c=CZ&p=zmax&f=",
    bounds: [
      [CHMI_RADAR_BOUNDS.south, CHMI_RADAR_BOUNDS.west],
      [CHMI_RADAR_BOUNDS.north, CHMI_RADAR_BOUNDS.east],
    ],
  },
};

function ClickPicker({ onPick }: { onPick: (p: Point) => void }) {
  useMapEvents({
    click: (e) => onPick({ lat: e.latlng.lat, lon: e.latlng.lng }),
  });
  return null;
}

function fmtPoint(p: Point | null): string {
  return p ? `${p.lat.toFixed(2)} °N, ${p.lon.toFixed(2)} °E` : "—";
}

/** Výber čiary na mape + približný vertikálny rez odrazivosťou. */
export default function CrossSectionPanel() {
  const [country, setCountry] = useState<Country>("SK");
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [from, setFrom] = useState<Point | null>(null);
  const [to, setTo] = useState<Point | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [radarFile, setRadarFile] = useState<string | null>(null);
  const [frames, setFrames] = useState<{ file: string; time: string }[]>([]);

  const run = useServerFn(getCrossSection);
  const mutation = useMutation({
    mutationFn: (v: { country: Country; from: Point; to: Point; frame?: string }) =>
      run({ data: v }),
  });
  const result = mutation.data;

  useEffect(() => {
    let cancel = false;
    fetch(CONF[country].geo)
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [country]);

  // zoznam dostupných snímok (zvyčajne posledné 1–2 dni), predvolene najnovšia
  useEffect(() => {
    let cancel = false;
    setRadarFile(null);
    setFrames([]);
    fetch(CONF[country].frames)
      .then((r) => r.json() as Promise<{ frames?: { file: string; time: string }[] }>)
      .then((d) => {
        const list = d.frames ?? [];
        if (cancel) return;
        setFrames(list);
        setRadarFile(list[list.length - 1]?.file ?? null);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [country]);

  const pick = (p: Point) => {
    if (!from || (from && to)) {
      setFrom(p);
      setTo(null);
      mutation.reset();
      return;
    }
    setTo(p);
    mutation.mutate({ country, from, to: p, frame: radarFile ?? undefined });
  };

  const changeFrame = (file: string) => {
    setRadarFile(file);
    if (from && to) mutation.mutate({ country, from, to, frame: file });
  };

  const renderData: CrossSectionRender | null = useMemo(() => {
    if (!result || !result.available) return null;
    return {
      grid: result.grid,
      rows: result.rows,
      cols: result.cols,
      topKm: result.topKm,
      lengthKm: result.lengthKm,
      etop: result.columns.map((c) => c.etop),
      time: result.time,
      countryLabel: CONF[country].label,
      fromLabel: fmtPoint(from),
      toLabel: fmtPoint(to),
    };
  }, [result, country, from, to]);

  // živý náhľad rezu
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !renderData) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawCrossSection(ctx, renderData, 52, 12, w - 64, h - 44);
  }, [renderData]);

  const openExport = async () => {
    if (!renderData || !result) return;
    setExportOpen(true);
    setBusy(true);
    try {
      const img = await renderCrossSectionImage(renderData, {
        maxDbz: result.stats.maxDbz,
        maxEtopKm: result.stats.maxEtopKm,
      });
      setPreview(img);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export zlyhal.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(["SK", "CZ"] as const).map((c) => (
          <Button
            key={c}
            size="sm"
            variant={country === c ? "default" : "secondary"}
            onClick={() => {
              setCountry(c);
              setFrom(null);
              setTo(null);
              mutation.reset();
            }}
          >
            {CONF[c].label}
          </Button>
        ))}
        {frames.length ? (
          <select
            className="h-9 rounded-md border border-border bg-background px-2 text-sm"
            value={radarFile ?? ""}
            onChange={(e) => changeFrame(e.target.value)}
            title="Čas snímky"
          >
            {frames.map((f) => (
              <option key={f.file} value={f.file}>
                {new Date(f.time).toLocaleString("sk-SK", {
                  day: "numeric",
                  month: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </option>
            ))}
          </select>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setFrom(null);
            setTo(null);
            mutation.reset();
          }}
        >
          <RotateCcw className="mr-2 h-4 w-4" /> Vymazať čiaru
        </Button>
        <Button size="sm" variant="secondary" disabled={!renderData} onClick={() => void openExport()}>
          <ImageDown className="mr-2 h-4 w-4" /> Stiahnuť obrázok
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Klikni na mapu dvakrát – prvý klik je začiatok, druhý koniec čiary rezu.
      </p>

      <div className="h-[42dvh] w-full overflow-hidden rounded-xl border border-border/60">
        {geo ? (
          <MapContainer
            key={country}
            center={CONF[country].center}
            zoom={7}
            zoomSnap={0.25}
            className="h-full w-full bg-background"
            attributionControl={false}
          >
            {radarFile ? (
              <ImageOverlay
                url={`${CONF[country].image}${encodeURIComponent(radarFile)}`}
                bounds={CONF[country].bounds}
                opacity={0.9}
                zIndex={410}
                className="radar-overlay-vivid"
              />
            ) : null}
            <GeoJSON data={geo} style={() => DISTRICT_BASE_STYLE} />
            <ClickPicker onPick={pick} />
            {from ? (
              <CircleMarker center={[from.lat, from.lon]} radius={5} pathOptions={{ color: "#38bdf8" }} />
            ) : null}
            {to ? (
              <CircleMarker center={[to.lat, to.lon]} radius={5} pathOptions={{ color: "#f43f5e" }} />
            ) : null}
            {from && to ? (
              <Polyline
                positions={[
                  [from.lat, from.lon],
                  [to.lat, to.lon],
                ]}
                pathOptions={{ color: "#ffffff", weight: 2, dashArray: "6 4" }}
              />
            ) : null}
          </MapContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Načítavam mapu…
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border/60 bg-card/50 p-3">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <LineChart className="h-4 w-4 text-primary" /> Odrazivosť podľa výšky
        </div>
        {mutation.isPending ? (
          <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Počítam rez…
          </div>
        ) : renderData ? (
          <>
            <canvas ref={canvasRef} className="h-64 w-full" />
            <div className="mt-2 flex flex-wrap gap-4 text-sm">
              <span>
                Najsilnejšie echo:{" "}
                <strong>
                  {result?.stats.maxDbz != null ? `${Math.round(result.stats.maxDbz)} dBZ` : "—"}
                </strong>
              </span>
              <span>
                Vrchol ozveny:{" "}
                <strong>
                  {result?.stats.maxEtopKm != null
                    ? `${result.stats.maxEtopKm.toFixed(1)} km`
                    : "—"}
                </strong>
              </span>
              <span>
                Dĺžka rezu: <strong>{result ? `${Math.round(result.lengthKm)} km` : "—"}</strong>
              </span>
            </div>
          </>
        ) : (
          <div className="flex h-48 items-center justify-center px-4 text-center text-sm text-muted-foreground">
            {mutation.isError
              ? "Rez sa nepodarilo vypočítať, skús to o chvíľu znova."
              : "Zatiaľ bez rezu – vyber dva body na mape."}
          </div>
        )}
        <p className="mt-2 text-[11px] text-muted-foreground">
          Výška je zobrazená od zeme (0 km) po 16 km. Profil je odborný odhad zložený z troch
          verejných kompozitov (maximálna odrazivosť, odrazivosť v 2 km a výška vrcholu ozveny),
          preto nejde o priamy rez surovými objemovými dátami.
        </p>
      </div>

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Vertikálny rez ako obrázok</DialogTitle>
            <DialogDescription>Grafika v jednotnom dizajne SWS.</DialogDescription>
          </DialogHeader>
          {busy ? (
            <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Pripravujem obrázok…
            </div>
          ) : preview ? (
            <img src={preview.dataUrl} alt="Náhľad vertikálneho rezu" className="rounded-lg" />
          ) : null}
          <div className="flex flex-wrap gap-2">
            <SocialDownloadButtons preview={preview} filename={crossSectionFilename()} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
