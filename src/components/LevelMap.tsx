import { useEffect, useState } from "react";
import { MapContainer, GeoJSON, ImageOverlay, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Loader2 } from "lucide-react";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import MapTimeline from "@/components/MapTimeline";
import { useT } from "@/i18n";

type Frame = { file: string; time: string };
export type LevelCountry = "SK" | "CZ";
export type LevelProduct = "etop" | "cappi";

const GEO: Record<LevelCountry, string> = {
  SK: "/data/sk-districts.geojson",
  CZ: "/data/cz-districts.geojson",
};

const BOUNDS: Record<LevelCountry, L.LatLngBoundsExpression> = {
  SK: [
    [46.0469, 13.6],
    [50.7, 23.8045],
  ],
  CZ: [
    [48.047275, 11.266869],
    [51.458369, 19.623974],
  ],
};

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.1));
  }, [data, map]);
  return null;
}

/** Mapa výškových radarových produktov (výška ozveny, odrazivosť v 2 km). */
export default function LevelMap({
  country,
  product,
}: {
  country: LevelCountry;
  product: LevelProduct;
}) {
  const t = useT();
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    fetch(GEO[country])
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (!cancel) setGeo(d);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [country]);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    setFrames([]);
    fetch(`/api/public/radar/level/frames?c=${country}&p=${product}`)
      .then((r) => r.json() as Promise<{ frames?: Frame[] }>)
      .then((d) => {
        if (cancel) return;
        const list = (d.frames ?? []).slice(-8);
        setFrames(list);
        setIndex(Math.max(0, list.length - 1));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [country, product]);

  const current = frames[Math.min(index, frames.length - 1)];

  return (
    <div>
      <div className="relative h-[52dvh] w-full overflow-hidden rounded-xl border border-border/60">
        {geo ? (
          <MapContainer
            center={[48.7, 19.5]}
            zoom={7}
            zoomSnap={0.25}
            className="h-full w-full bg-background"
            attributionControl={false}
          >
            <FitToBounds data={geo} />
            <GeoJSON data={geo} style={() => DISTRICT_BASE_STYLE} />
            {current ? (
              <ImageOverlay
                key={`${country}-${product}-${current.file}`}
                url={`/api/public/radar/level/image?c=${country}&p=${product}&f=${encodeURIComponent(current.file)}`}
                bounds={BOUNDS[country]}
                opacity={0.85}
              />
            ) : null}
          </MapContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t("map.loadingMap")}
          </div>
        )}
      </div>
      <MapTimeline
        frames={frames.map((f) => new Date(f.time).getTime())}
        index={index}
        onIndex={setIndex}
        loading={loading}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        {product === "etop" ? (
          <>
            <span>{t("map.level.echoTopHeight")}</span>
            {[
              ["2 km", "#3884ff"],
              ["4 km", "#38bdf8"],
              ["6 km", "#22c55e"],
              ["8 km", "#facc15"],
              ["10 km", "#f97316"],
              ["12 km", "#f43f5e"],
              ["15 km+", "#d946ef"],
            ].map(([label, color]) => (
              <span key={label} className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-2.5 w-4 rounded-sm"
                  style={{ background: color }}
                />
                {label}
              </span>
            ))}
          </>
        ) : (
          <span>{t("map.level.reflectivity2km")}</span>
        )}
      </div>
    </div>
  );
}
