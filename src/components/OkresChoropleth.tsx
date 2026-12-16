import { useMemo, useState } from "react";
import type { FeatureCollection, Geometry, Position } from "geojson";
import { colorAt, type HeatStops } from "@/lib/heat";
import { DISTRICT_CENTERS } from "@/lib/district-centers";

const W = 1000;
const COS = Math.cos((48.7 * Math.PI) / 180);

function bounds(geo: FeatureCollection) {
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  const visit = (ring: Position[]) => {
    for (const p of ring) {
      const lon = p[0] ?? 0,
        lat = p[1] ?? 0;
      if (lon < x0) x0 = lon;
      if (lon > x1) x1 = lon;
      if (lat < y0) y0 = lat;
      if (lat > y1) y1 = lat;
    }
  };
  for (const f of geo.features) {
    const g = f.geometry;
    if (g.type === "Polygon") g.coordinates.forEach(visit);
    else if (g.type === "MultiPolygon") g.coordinates.flat().forEach(visit);
  }
  return { x0, x1, y0, y1 };
}

/** Farba okresu podľa hodnoty – odmocninová škála, aby vynikli aj slabšie okresy. */
export function okresColor(stops: HeatStops, value: number, max: number): string {
  const [r, g, b] = colorAt(stops, 0.05 + 0.95 * Math.sqrt(value / Math.max(1, max)));
  return `rgb(${r},${g},${b})`;
}

/**
 * Jednoduchá mapa okresov SR vyfarbená podľa hodnoty (SVG, bez mapového podkladu).
 * `id` umožňuje mapu vložiť do sťahovaného obrázka.
 */
export default function OkresChoropleth({
  geo,
  values,
  stops,
  unit,
  id,
  labels = 14,
}: {
  geo: FeatureCollection;
  values: Record<string, number>;
  stops: HeatStops;
  /** text za číslom v popise okresu, napr. „výbojov“ */
  unit: string;
  id?: string;
  /** koľko najsilnejších okresov dostane číslo priamo v mape */
  labels?: number;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const { paths, height, px, py } = useMemo(() => {
    const b = bounds(geo);
    const k = W / ((b.x1 - b.x0) * COS);
    const px = (lon: number) => (lon - b.x0) * COS * k;
    const py = (lat: number) => (b.y1 - lat) * k;
    const ring = (r: Position[]) =>
      r
        .map((p, i) => `${i ? "L" : "M"}${px(p[0] ?? 0).toFixed(1)},${py(p[1] ?? 0).toFixed(1)}`)
        .join("") + "Z";
    const path = (g: Geometry) =>
      g.type === "Polygon"
        ? g.coordinates.map(ring).join("")
        : g.type === "MultiPolygon"
          ? g.coordinates.flat().map(ring).join("")
          : "";
    return {
      paths: geo.features.map((f) => ({
        name: String(f.properties?.["name"] ?? ""),
        d: path(f.geometry),
      })),
      height: Math.round((b.y1 - b.y0) * k),
      px,
      py,
    };
  }, [geo]);

  const max = Math.max(1, ...Object.values(values));
  const top = useMemo(
    () =>
      new Set(
        Object.entries(values)
          .filter(([, v]) => v > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, labels)
          .map(([name]) => name),
      ),
    [values, labels],
  );

  return (
    <div>
      <svg
        id={id}
        viewBox={`0 0 ${W} ${height}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Mapa okresov Slovenska – ${unit}`}
      >
        {paths.map((p) => {
          const v = values[p.name] ?? 0;
          return (
            <path
              key={p.name}
              d={p.d}
              fill={v > 0 ? okresColor(stops, v, max) : "var(--muted)"}
              stroke={picked === p.name ? "var(--foreground)" : "var(--border)"}
              strokeWidth={picked === p.name ? 2.5 : 1}
              className="cursor-pointer"
              onClick={() => setPicked(p.name === picked ? null : p.name)}
            >
              <title>{`${p.name}: ${v} ${unit}`}</title>
            </path>
          );
        })}
        {DISTRICT_CENTERS.filter((c) => top.has(c.name)).map((c) => (
          <text
            key={c.name}
            x={px(c.lon)}
            y={py(c.lat) + 6}
            textAnchor="middle"
            fontSize={19}
            fontWeight={800}
            fill="#fff"
            stroke="#0b1220"
            strokeWidth={4}
            paintOrder="stroke"
            pointerEvents="none"
          >
            {values[c.name]}
          </text>
        ))}
      </svg>
      <p className="mt-2 min-h-5 text-sm" aria-live="polite">
        {picked ? (
          <>
            <span className="font-semibold">{picked}</span>: {values[picked] ?? 0} {unit}
          </>
        ) : (
          <span className="text-xs text-muted-foreground">
            Ťuknutím na okres zobrazíš jeho hodnotu.
          </span>
        )}
      </p>
    </div>
  );
}
