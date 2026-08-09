import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, CircleMarker, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Wind } from "lucide-react";
import { listRecentGusts, type WindGust } from "@/lib/wind.functions";
import { WIND_LEVELS, WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";
import { useIsStaff } from "@/hooks/useIsStaff";
import WindImageExport from "@/components/WindImageExport";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.08));
  }, [data, map]);
  return null;
}

function radiusFor(gustMs: number): number {
  return 8 + Math.min(16, (gustMs - WIND_LEVELS.report + 2) * 1.4);
}

export default function WindMap() {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const { isStaff } = useIsStaff();
  const fetchGusts = useServerFn(listRecentGusts);

  useEffect(() => {
    let alive = true;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => {
        if (alive) setGeo(d);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const { data } = useQuery({
    queryKey: ["wind-gusts"],
    queryFn: () => fetchGusts(),
    refetchInterval: 5 * 60_000,
    staleTime: 4 * 60_000,
    refetchOnWindowFocus: false,
  });

  const gusts: WindGust[] = useMemo(() => data ?? [], [data]);
  const top = useMemo(() => [...gusts].sort((a, b) => b.gust - a.gust).slice(0, 10), [gusts]);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-border bg-card/40">
        {geo ? (
          <MapContainer
            center={[48.7, 19.5]}
            zoom={7}
            scrollWheelZoom
            attributionControl={false}
            className="aspect-[2/1] w-full"
            style={{ background: "#0b1220" }}
          >
            <FitToBounds data={geo} />
            <GeoJSON
              data={geo}
              style={() => ({
                color: "rgba(255,255,255,0.35)",
                weight: 0.7,
                fillColor: "#243244",
                fillOpacity: 0.55,
              })}
            />
            {gusts.map((g) => {
              const level = windLevel(g.gust);
              if (level === "none") return null;
              const color = WIND_LEVEL_COLOR[level];
              return (
                <CircleMarker
                  key={g.id}
                  center={[g.lat, g.lon]}
                  radius={radiusFor(g.gust)}
                  pathOptions={{ color, weight: 2, fillColor: color, fillOpacity: 0.35 }}
                >
                  <Tooltip direction="top">
                    <span className="text-xs font-medium">
                      {g.name}: {toKmh(g.gust)} km/h
                    </span>
                  </Tooltip>
                </CircleMarker>
              );
            })}
          </MapContainer>
        ) : (
          <div className="aspect-[2/1] w-full animate-pulse bg-muted/20" />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          {(["report", "warning", "danger"] as const).map((lvl) => (
            <span key={lvl} className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: WIND_LEVEL_COLOR[lvl] }}
              />
              nad {toKmh(WIND_LEVELS[lvl])} km/h
            </span>
          ))}
        </div>
        {isStaff && <WindImageExport gusts={gusts} />}
      </div>

      <div className="rounded-xl border border-border bg-card/40 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Wind className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Najsilnejšie nárazy za poslednú hodinu
          </h2>
        </div>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Momentálne nie sú namerané výrazné nárazy vetra.
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {top.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">
                  {g.name}
                  {g.okres ? (
                    <span className="text-muted-foreground"> · okres {g.okres}</span>
                  ) : null}
                </span>
                <span
                  className="shrink-0 font-mono font-semibold"
                  style={{
                    color:
                      WIND_LEVEL_COLOR[
                        windLevel(g.gust) === "none"
                          ? "report"
                          : (windLevel(g.gust) as "report" | "warning" | "danger")
                      ],
                  }}
                >
                  {toKmh(g.gust)} km/h
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
