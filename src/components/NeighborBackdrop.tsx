import { useEffect, useRef, useState } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import type { FeatureCollection, Geometry } from "geojson";
import { loadGeo } from "@/lib/geo-cache";
import { logError } from "@/lib/log-error";
import { placeLabels, type PlacedLabel, type Ring } from "@/lib/neighbor-labels";

export type HomeCountry = "sk" | "cz" | "at" | "pl" | "hu";

/** Názvy vo vrstve eu-countries.geojson → popis na mape. */
const NAMES: Record<string, string> = {
  Slovakia: "Slovensko",
  Czechia: "Česko",
  Poland: "Poľsko",
  Hungary: "Maďarsko",
  Austria: "Rakúsko",
  Ukraine: "Ukrajina",
  Germany: "Nemecko",
  Romania: "Rumunsko",
  Serbia: "Srbsko",
  Croatia: "Chorvátsko",
  Slovenia: "Slovinsko",
  Italy: "Taliansko",
  Switzerland: "Švajčiarsko",
  Lithuania: "Litva",
  Belarus: "Bielorusko",
};
const HOME_NAME: Record<HomeCountry, string> = {
  sk: "Slovakia",
  cz: "Czechia",
  at: "Austria",
  pl: "Poland",
  hu: "Hungary",
};
/** Obrysy sa prepočítajú raz pre toto priblíženie, potom sa už len posúvajú a škálujú. */
const REF_ZOOM = 7;

const project = (lon: number, lat: number): [number, number] => {
  const p = L.CRS.EPSG3857.latLngToPoint(L.latLng(lat, lon), REF_ZOOM);
  return [p.x, p.y];
};

function rings(g: Geometry | null): Ring[] {
  const polys =
    g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : [];
  return polys.flatMap((p) => (p[0] ? [p[0].map((c) => project(c[0]!, c[1]!))] : []));
}

const toPath = (rs: Ring[]) =>
  rs.map((r) => `M${r.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`).join("");

type Shapes = {
  neighbors: { name: string; rings: Ring[]; d: string }[];
  home: Ring[];
  homeD: string;
};

async function loadShapes(home: HomeCountry | null): Promise<Shapes> {
  const [eu, own] = await Promise.all([
    loadGeo("/data/eu-countries.geojson"),
    home ? loadGeo(`/data/${home}-outline.geojson`) : null,
  ]);
  const nameOf = (f: FeatureCollection["features"][number]) =>
    (f.properties as { name?: string } | null)?.name ?? "";
  const neighbors = eu.features
    .filter((f) => NAMES[nameOf(f)] && !(home && nameOf(f) === HOME_NAME[home]))
    .map((f) => {
      const r = rings(f.geometry);
      return { name: NAMES[nameOf(f)]!, rings: r, d: toPath(r) };
    });
  const homeRings = (own?.features ?? []).flatMap((f) => rings(f.geometry));
  return { neighbors, home: homeRings, homeD: toPath(homeRings) };
}

/**
 * Pozadie mapy: stlmené susedné štáty s názvami, ktoré sa na okrajoch strácajú do stránky.
 * Patrí dovnútra MapContainer, leží pod všetkými vrstvami a hýbe sa spolu s mapou.
 */
export default function NeighborBackdrop({
  home: homeCode = "sk",
  names: showNames = true,
}: {
  /** krajina mapy; null = prehľad viacerých krajín bez zvýraznenej domácej */
  home?: HomeCountry | Uppercase<HomeCountry> | null;
  /** názvy štátov; vo výreze okolia ich prekrývajú dáta a popisy miest */
  names?: boolean;
}) {
  const home = homeCode ? (homeCode.toLowerCase() as HomeCountry) : null;
  const map = useMap();
  const group = useRef<SVGGElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const [shapes, setShapes] = useState<Shapes | null>(null);
  const [labels, setLabels] = useState<PlacedLabel[]>([]);

  useEffect(() => {
    let alive = true;
    loadShapes(home)
      .then((s) => {
        if (alive) setShapes(s);
      })
      .catch(logError("NeighborBackdrop"));
    return () => {
      alive = false;
    };
  }, [home]);

  useEffect(() => {
    if (!shapes) return;
    const g = group.current;
    const box = names.current;
    if (!g || !box) return;
    // poloha ľavého horného rohu rámika, voči ktorej sú umiestnené názvy
    let placedAt = L.point(0, 0);

    const apply = (min: L.Point, zoom: number, animate: boolean) => {
      const s = map.getZoomScale(zoom, REF_ZOOM);
      // rovnaký priebeh ako .leaflet-zoom-anim
      g.style.transition = animate ? "transform 0.25s cubic-bezier(0, 0, 0.25, 1)" : "none";
      g.style.transform = `translate(${-min.x}px, ${-min.y}px) scale(${s})`;
    };
    const follow = () => {
      const min = map.getPixelBounds().min!;
      apply(min, map.getZoom(), false);
      box.style.transform = `translate(${placedAt.x - min.x}px, ${placedAt.y - min.y}px)`;
    };
    const place = () => {
      const size = map.getSize();
      if (!size.x || !size.y) return;
      const min = map.getPixelBounds().min!;
      const s = map.getZoomScale(map.getZoom(), REF_ZOOM);
      const shift = (r: Ring): Ring => r.map(([x, y]) => [x * s - min.x, y * s - min.y]);
      placedAt = min;
      follow();
      setLabels(
        placeLabels(
          shapes.neighbors.map((n) => ({ name: n.name, rings: n.rings.map(shift) })),
          shapes.home.map(shift),
          { w: size.x, h: size.y },
          size.x < 640 ? 9 : 12,
        ),
      );
      box.style.opacity = "1";
    };
    const zoomStart = () => {
      box.style.opacity = "0";
    };
    const zoomAnim = (e: L.ZoomAnimEvent) =>
      apply(map.project(e.center, e.zoom).subtract(map.getSize().divideBy(2)), e.zoom, true);

    place();
    map.on("move", follow);
    map.on("moveend resize", place);
    map.on("zoomstart", zoomStart);
    map.on("zoomanim", zoomAnim);
    return () => {
      map.off("move", follow);
      map.off("moveend resize", place);
      map.off("zoomstart", zoomStart);
      map.off("zoomanim", zoomAnim);
    };
  }, [map, shapes]);

  return (
    <div className="sws-neighbors" aria-hidden="true">
      {shapes ? (
        <svg>
          <g ref={group}>
            {shapes.neighbors.map((n) => (
              <path key={n.name} d={n.d} className="sws-neighbor" />
            ))}
            <path d={shapes.homeD} className="sws-neighbor-home" />
          </g>
        </svg>
      ) : null}
      <div ref={names} className="sws-neighbor-names">
        {(showNames ? labels : []).map((l) => (
          <span key={l.name} style={{ left: l.x, top: l.y }}>
            {l.name}
          </span>
        ))}
      </div>
    </div>
  );
}
