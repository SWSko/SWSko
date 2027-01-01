import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  Marker,
  Polyline,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import NeighborBackdrop from "@/components/NeighborBackdrop";
import MapFullscreen from "@/components/MapFullscreen";
import { DISTRICT_BASE_STYLE } from "@/lib/geo-utils";
import { fmtHail, hailClass, layoutHailCards, type HailReport } from "@/lib/hail";

function FitToBounds({ data }: { data: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(data).getBounds();
    const fit = () => map.fitBounds(bounds, { padding: [12, 12], animate: false });
    fit();
    map.setMaxBounds(bounds.pad(0.25));
    // otočenie telefónu alebo celá obrazovka
    map.on("resize", fit);
    return () => {
      map.off("resize", fit);
    };
  }, [data, map]);
  return null;
}

/** Na telefóne menšie kartičky, aby fotky nezakryli mapu. */
const SIZES = {
  phone: { photo: 28, w: 43, badge: 16, font: 10 },
  desktop: { photo: 58, w: 58, badge: 20, font: 12 },
};
type CardSize = (typeof SIZES)["phone"];

function cardIcon(r: HailReport, size: CardSize, h: number, anchor: [number, number]) {
  const { w, badge, font } = size;
  const c = hailClass(r.size_cm);
  const box = document.createElement("div");
  box.style.cssText = `width:${w}px;height:${h}px;overflow:hidden;border-radius:8px;border:2px solid ${c.color};background:${c.color};box-shadow:0 2px 8px rgba(0,0,0,.5);box-sizing:border-box`;
  if (r.photoUrl) {
    const img = document.createElement("img");
    img.src = r.photoUrl;
    img.alt = "";
    img.style.cssText = `display:block;width:100%;height:${h - badge}px;object-fit:cover`;
    box.append(img);
  }
  const label = document.createElement("div");
  label.textContent = fmtHail(r.size_cm);
  label.style.cssText = `height:${badge - 4}px;line-height:${badge - 4}px;text-align:center;font-weight:800;font-size:${font}px;white-space:nowrap;color:${c.ink}`;
  box.append(label);
  return L.divIcon({ html: box, className: "", iconSize: [w, h], iconAnchor: anchor });
}

function Cards({ list, onSelect }: { list: HailReport[]; onSelect: (r: HailReport) => void }) {
  const map = useMap();
  const [view, setView] = useState({ zoom: map.getZoom(), width: map.getSize().x });
  const update = useCallback(() => setView({ zoom: map.getZoom(), width: map.getSize().x }), [map]);
  // mapa sa na Slovensko priblíži skôr, než začneme počúvať jej udalosti
  useEffect(update, [update]);
  useMapEvents({ zoomend: update, resize: update });

  const cards = useMemo(() => {
    const phone = view.width < 640;
    const size = phone ? SIZES.phone : SIZES.desktop;
    const sorted = [...list].sort((a, b) => b.size_cm - a.size_cm);
    const points = sorted.map((r) => {
      const p = map.project([r.lat, r.lon], view.zoom);
      return {
        x: p.x,
        y: p.y,
        w: size.w,
        h: r.photoUrl ? size.photo + size.badge : size.badge,
      };
    });
    const nw = map.project([phone ? 49.95 : 49.64, 16.75], view.zoom);
    const se = map.project([phone ? 47.1 : 47.7, 22.65], view.zoom);
    const pos = layoutHailCards(points, { x: nw.x, y: nw.y, w: se.x - nw.x, h: se.y - nw.y });
    return sorted.map((r, i) => {
      const { x, y, w, h } = points[i]!;
      const { x: cx, y: cy } = pos[i]!;
      return {
        r,
        icon: cardIcon(r, size, h, [x - cx, y - cy]),
        center: map.unproject([cx + w / 2, cy + h / 2], view.zoom),
      };
    });
  }, [list, map, view]);

  return (
    <>
      {cards.map(({ r, icon, center }, i) => (
        <Fragment key={r.id}>
          <Polyline
            positions={[[r.lat, r.lon], center]}
            interactive={false}
            pathOptions={{ color: hailClass(r.size_cm).color, weight: 2 }}
          />
          <CircleMarker
            center={[r.lat, r.lon]}
            radius={4}
            interactive={false}
            pathOptions={{
              color: "#ffffff",
              weight: 1.5,
              fillColor: hailClass(r.size_cm).color,
              fillOpacity: 1,
            }}
          />
          <Marker
            position={[r.lat, r.lon]}
            icon={icon}
            title={`${r.place}, ${fmtHail(r.size_cm)}`}
            zIndexOffset={(cards.length - i) * 10}
            eventHandlers={{ click: () => onSelect(r) }}
          />
        </Fragment>
      ))}
    </>
  );
}

/** Mapa okresov s nahlásenými krúpmi: malá fotka a veľkosť pri mieste nálezu. */
export default function HailMap({
  geo,
  list,
  onSelect,
}: {
  geo: FeatureCollection;
  list: HailReport[];
  onSelect: (r: HailReport) => void;
}) {
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl sm:aspect-[2/1]">
      <MapContainer
        center={[48.7, 19.5]}
        zoom={7}
        scrollWheelZoom={false}
        zoomSnap={0.25}
        style={{ height: "100%", width: "100%", background: "transparent" }}
      >
        <NeighborBackdrop />
        <FitToBounds data={geo} />
        <GeoJSON data={geo} style={{ ...DISTRICT_BASE_STYLE }} interactive={false} />
        <Cards list={list} onSelect={onSelect} />
        <MapFullscreen />
      </MapContainer>
    </div>
  );
}
