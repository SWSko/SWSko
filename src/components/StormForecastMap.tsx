import { useEffect, useMemo, useState } from "react";
import type { FeatureCollection, Position } from "geojson";

/** Úrovne pravdepodobnosti výskytu búrok (výplň okresu). */
export const PROBABILITY_LEVELS = [
  { value: 0, label: "Bez rizika", color: "transparent" },
  { value: 1, label: "Nízka", color: "#31d3e8" },
  { value: 2, label: "Stredná", color: "#2438d8" },
  { value: 3, label: "Vysoká", color: "#7b2a86" },
] as const;

/** Úrovne intenzity búrok (obrys okresu). */
export const INTENSITY_LEVELS = [
  { value: 0, label: "Neurčená", color: "transparent", desc: "" },
  {
    value: 1,
    label: "Nevýrazné",
    color: "#8b93c9",
    desc: "prechodne silnejšie zrážky, mierne zosilnenie vetra a krúpy do 2 cm",
  },
  {
    value: 2,
    label: "Silné",
    color: "#f59e0b",
    desc: "intenzívnejšie zrážky, výraznejšie zosilnenie vetra a krúpy 2 – 5 cm",
  },
  {
    value: 3,
    label: "Intenzívne",
    color: "#ef4444",
    desc: "výdatné zrážky, výrazné nárazy vetra a krúpy s priemerom aj viac ako 5 cm",
  },
] as const;

export type DistrictLevel = { p: number; i: number };
export type DistrictLevels = Record<string, DistrictLevel>;

export const probabilityColor = (p: number) =>
  PROBABILITY_LEVELS.find((l) => l.value === p)?.color ?? "transparent";
export const intensityColor = (i: number) =>
  INTENSITY_LEVELS.find((l) => l.value === i)?.color ?? "transparent";

const VB_W = 1000;
const VB_H = 520;

type Shape = { name: string; d: string };

/** Jednoduchá projekcia lon/lat do viewBoxu s korekciou na zemepisnú šírku. */
function buildShapes(geo: FeatureCollection): Shape[] {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  const rings = (coords: unknown): Position[][] => {
    const out: Position[][] = [];
    const walk = (node: unknown, depth: number) => {
      if (!Array.isArray(node)) return;
      if (depth === 0) return;
      if (typeof node[0] === "number") return;
      if (Array.isArray(node[0]) && typeof (node[0] as unknown[])[0] === "number") {
        out.push(node as Position[]);
        return;
      }
      for (const child of node) walk(child, depth - 1);
    };
    walk(coords, 4);
    return out;
  };

  const features = geo.features.map((f) => ({
    name: (f.properties as { name?: string } | undefined)?.name ?? "",
    rings: rings((f.geometry as { coordinates?: unknown }).coordinates),
  }));

  for (const f of features) {
    for (const ring of f.rings) {
      for (const [lon, lat] of ring) {
        if (lon! < minLon) minLon = lon!;
        if (lon! > maxLon) maxLon = lon!;
        if (lat! < minLat) minLat = lat!;
        if (lat! > maxLat) maxLat = lat!;
      }
    }
  }

  const latScale = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = (maxLon - minLon) * latScale;
  const spanY = maxLat - minLat;
  const pad = 10;
  const scale = Math.min((VB_W - pad * 2) / spanX, (VB_H - pad * 2) / spanY);
  const offX = (VB_W - spanX * scale) / 2;
  const offY = (VB_H - spanY * scale) / 2;

  const project = (lon: number, lat: number): [number, number] => [
    offX + (lon - minLon) * latScale * scale,
    offY + (maxLat - lat) * scale,
  ];

  return features
    .filter((f) => f.name)
    .map((f) => ({
      name: f.name,
      d: f.rings
        .map(
          (ring) =>
            ring
              .map(([lon, lat], idx) => {
                const [x, y] = project(lon!, lat!);
                return `${idx === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
              })
              .join(" ") + " Z",
        )
        .join(" "),
    }));
}

export function useDistrictShapes(): Shape[] {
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
  return useMemo(() => (geo ? buildShapes(geo) : []), [geo]);
}

type Props = {
  levels: DistrictLevels;
  /** Ak je zadané, mapa je klikateľná (admin editor). */
  onDistrictClick?: (name: string) => void;
  className?: string;
};

/** Mapa predpovede búrok v našom vizuáli — okresy SR ako SVG. */
export default function StormForecastMap({ levels, onDistrictClick, className }: Props) {
  const shapes = useDistrictShapes();
  const interactive = Boolean(onDistrictClick);

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="h-auto w-full"
        role="img"
        aria-label="Mapa predpovede búrok podľa okresov Slovenska"
      >
        {shapes.map((s) => {
          const lvl = levels[s.name];
          const p = lvl?.p ?? 0;
          const i = lvl?.i ?? 0;
          const fill = p > 0 ? probabilityColor(p) : "var(--district-fill, hsl(215 25% 20%))";
          const stroke = i > 0 ? intensityColor(i) : "var(--district-stroke, hsl(215 20% 40%))";
          return (
            <path
              key={s.name}
              d={s.d}
              fill={fill}
              fillOpacity={p > 0 ? 0.8 : 0.25}
              stroke={stroke}
              strokeWidth={i > 0 ? 2.4 : 0.6}
              strokeLinejoin="round"
              className={interactive ? "cursor-pointer hover:fill-primary/40" : undefined}
              onClick={onDistrictClick ? () => onDistrictClick(s.name) : undefined}
            >
              <title>{s.name}</title>
            </path>
          );
        })}
      </svg>
    </div>
  );
}