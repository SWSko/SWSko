import { useEffect, useMemo, useState } from "react";
import { MapContainer, GeoJSON, Popup, Marker, useMap } from "react-leaflet";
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

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function colorForCount(count: number): string {
  if (count <= 0) return "#334155"; // base gray-blue for Slovakia
  if (count === 1) return "#3b82f6";
  if (count <= 3) return "#0ea5e9";
  if (count <= 6) return "#eab308";
  if (count <= 12) return "#f97316";
  return "#ef4444";
}

function hlaseniaWord(n: number): string {
  if (n === 1) return "hlásenie";
  if (n >= 2 && n <= 4) return "hlásenia";
  return "hlásení";
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const layer = L.geoJSON(data);
    const bounds = layer.getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.05));
  }, [data, map]);
  return null;
}

const LEGEND: { color: string; label: string }[] = [
  { color: "#334155", label: "0" },
  { color: "#3b82f6", label: "1" },
  { color: "#0ea5e9", label: "2–3" },
  { color: "#eab308", label: "4–6" },
  { color: "#f97316", label: "7–12" },
  { color: "#ef4444", label: "13+" },
];

const JAV_STYLE: Record<string, { color: string; emoji: string }> = {
  "Búrka": { color: "#8b5cf6", emoji: "⛈️" },
  "Krupobitie": { color: "#22d3ee", emoji: "🧊" },
  "Silný vietor": { color: "#14b8a6", emoji: "🌬️" },
  "Prívalový dážď": { color: "#3b82f6", emoji: "🌧️" },
  "Záplava": { color: "#0ea5e9", emoji: "🌊" },
  "Blesk / bleskový výboj": { color: "#eab308", emoji: "⚡" },
  "Sneženie": { color: "#e2e8f0", emoji: "❄️" },
  "Poľadovica": { color: "#7dd3fc", emoji: "🧊" },
  "Tornádo / húľava": { color: "#ef4444", emoji: "🌪️" },
  "Hmla": { color: "#94a3b8", emoji: "🌫️" },
  "Iné": { color: "#f97316", emoji: "❗" },
};

function styleForJav(typ: string): { color: string; emoji: string } {
  return JAV_STYLE[typ] ?? { color: "#f97316", emoji: "❗" };
}

function javIcon(typ: string): L.DivIcon {
  const { color, emoji } = styleForJav(typ);
  return L.divIcon({
    className: "reports-jav-marker",
    html: `<span class="reports-jav-pin" style="--pin:${color}"><span class="reports-jav-emoji">${emoji}</span></span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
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

  const reportsByOkres = useMemo(() => {
    const m: Record<string, Report[]> = {};
    for (const r of reports) {
      if (!r.okres) continue;
      const key = normalize(r.okres);
      (m[key] ||= []).push(r);
    }
    return m;
  }, [reports]);

  const styleFn = (feature?: Feature) => {
    const name = (feature?.properties as { name?: string } | undefined)?.name ?? "";
    const count = normalizedCounts[normalize(name)] ?? 0;
    return {
      color: "#ffffff",
      weight: 1,
      fillColor: colorForCount(count),
      fillOpacity: count > 0 ? 0.75 : 0.55,
    };
  };

  const onEach = (feature: Feature, layer: L.Layer) => {
    const name = (feature.properties as { name?: string } | undefined)?.name ?? "";
    const key = normalize(name);
    const count = normalizedCounts[key] ?? 0;
    const swatch = colorForCount(count);

    layer.bindTooltip(
      `<div class="reports-tt">
         <div class="reports-tt-title">
           <span class="reports-tt-dot" style="background:${swatch}"></span>
           Okres ${escapeHtml(name)}
         </div>
         <div class="reports-tt-sub">${count} ${hlaseniaWord(count)}</div>
       </div>`,
      { sticky: true, direction: "top", opacity: 1, className: "reports-tooltip" },
    );

    const list = reportsByOkres[key] ?? [];
    const items = list
      .slice(0, 6)
      .map((r) => {
        const when = new Date(r.created_at).toLocaleString("sk-SK", {
          dateStyle: "short",
          timeStyle: "short",
        });
        return `<li>
          <div class="reports-pop-row">
            <strong>${escapeHtml(r.typ_javu)}</strong>
            <span class="reports-pop-time">${when}</span>
          </div>
          <div class="reports-pop-loc">${escapeHtml(r.lokalita)}</div>
          ${r.text_hlasenia ? `<div class="reports-pop-text">${escapeHtml(r.text_hlasenia)}</div>` : ""}
          <div class="reports-pop-author">— ${escapeHtml(r.author_name ?? "Anonym")}</div>
        </li>`;
      })
      .join("");
    const more = list.length > 6 ? `<div class="reports-pop-more">+ ${list.length - 6} ďalších</div>` : "";
    const body = list.length
      ? `<ul class="reports-pop-list">${items}</ul>${more}`
      : `<div class="reports-pop-empty">Zatiaľ žiadne hlásenia z tohto okresu.</div>`;

    layer.bindPopup(
      `<div class="reports-pop">
         <div class="reports-pop-head">
           <span class="reports-tt-dot" style="background:${swatch}"></span>
           <div>
             <div class="reports-pop-title">Okres ${escapeHtml(name)}</div>
             <div class="reports-pop-count">${count} ${hlaseniaWord(count)}</div>
           </div>
         </div>
         ${body}
       </div>`,
      { maxWidth: 320, className: "reports-popup" },
    );
  };

  const withCoords = reports.filter((r) => r.lat != null && r.lon != null);

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-border bg-[#0b1015] aspect-[2/1]">
      <MapContainer
        center={[48.7, 19.7]}
        zoom={7}
        style={{ height: "100%", width: "100%", background: "#0b1015" }}
        zoomControl={false}
        attributionControl={false}
        dragging={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        boxZoom={false}
        keyboard={false}
        zoomSnap={0.1}
      >
        {geo ? (
          <>
            <FitToBounds data={geo} />
            <GeoJSON
              key={JSON.stringify(normalizedCounts)}
              data={geo}
              style={styleFn}
              onEachFeature={onEach}
            />
          </>
        ) : null}
        {withCoords.map((r) => (
          <Marker
            key={r.id}
            position={[Number(r.lat), Number(r.lon)]}
            icon={javIcon(r.typ_javu)}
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
          </Marker>
        ))}
      </MapContainer>

      <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg border border-border/70 bg-background/85 px-3 py-2 text-[11px] shadow-lg backdrop-blur">
        <div className="mb-1 font-medium text-foreground/90">Počet hlásení v okrese</div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {LEGEND.map((l) => (
            <span key={l.label} className="flex items-center gap-1.5 text-muted-foreground">
              <span className="inline-block h-3 w-3 rounded-sm" style={{ background: l.color }} />
              {l.label}
            </span>
          ))}
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-3 right-3 z-[500] max-w-[260px] rounded-lg border border-border/70 bg-background/85 px-3 py-2 text-[11px] shadow-lg backdrop-blur">
        <div className="mb-1 font-medium text-foreground/90">Typy javov</div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {Object.entries(JAV_STYLE).map(([name, s]) => (
            <span key={name} className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px]"
                style={{ background: s.color, boxShadow: "0 0 0 1px rgba(255,255,255,0.4)" }}
              >
                {s.emoji}
              </span>
              <span className="truncate">{name}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}