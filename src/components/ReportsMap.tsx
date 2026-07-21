import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, GeoJSON, Marker, Popup, CircleMarker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import type { Report } from "@/lib/reports.functions";

delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: string })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const SLOVAKIA_CENTER: [number, number] = [48.7, 19.7];

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function colorForCount(count: number): string {
  if (count <= 0) return "transparent";
  if (count === 1) return "#3b82f6";
  if (count <= 3) return "#0ea5e9";
  if (count <= 6) return "#eab308";
  if (count <= 12) return "#f97316";
  return "#ef4444";
}

export default function ReportsMap({
  reports,
  okresCounts,
}: {
  reports: Report[];
  okresCounts: Record<string, number>;
}) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);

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

  const normalizedCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const [k, v] of Object.entries(okresCounts)) m[normalize(k)] = v;
    return m;
  }, [okresCounts]);

  const styleFn = (feature?: Feature) => {
    const name = (feature?.properties as { name?: string } | undefined)?.name ?? "";
    const count = normalizedCounts[normalize(name)] ?? 0;
    return {
      color: "#334155",
      weight: 1,
      fillColor: colorForCount(count),
      fillOpacity: count > 0 ? 0.55 : 0.05,
    };
  };

  const onEach = (feature: Feature, layer: L.Layer) => {
    const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
    const count = normalizedCounts[normalize(name)] ?? 0;
    layer.bindTooltip(
      `<strong>${name}</strong><br/>${count} ${count === 1 ? "hlásenie" : count >= 2 && count <= 4 ? "hlásenia" : "hlásení"}`,
      { sticky: true },
    );
  };

  const withCoords = reports.filter((r) => r.lat != null && r.lon != null);

  return (
    <div className="h-[70vh] min-h-[500px] w-full overflow-hidden rounded-xl border border-border">
      <MapContainer
        center={SLOVAKIA_CENTER}
        zoom={8}
        minZoom={7}
        style={{ height: "100%", width: "100%", background: "#0b1015" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          opacity={0.55}
        />
        {geo ? (
          <GeoJSON key={JSON.stringify(normalizedCounts)} data={geo} style={styleFn} onEachFeature={onEach} />
        ) : null}
        {withCoords.map((r) => (
          <CircleMarker
            key={r.id}
            center={[Number(r.lat), Number(r.lon)]}
            radius={6}
            pathOptions={{ color: "#f8fafc", fillColor: "#ef4444", fillOpacity: 0.9, weight: 1 }}
          >
            <Popup>
              <div className="text-sm">
                <strong>{r.typ_javu}</strong>
                <br />
                {r.lokalita}
                {r.okres ? `, okres ${r.okres}` : ""}
                {r.text_hlasenia ? <div className="mt-1">{r.text_hlasenia}</div> : null}
                <div className="mt-1 text-xs text-muted-foreground">
                  {r.author_name ?? "Anonym"} · {new Date(r.created_at).toLocaleString("sk-SK")}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}