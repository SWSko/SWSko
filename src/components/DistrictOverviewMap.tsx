import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { FeatureCollection, Geometry, Position } from "geojson";
import { Button } from "@/components/ui/button";
import { fetchAladinDistricts } from "@/lib/district-forecast.data";
import SEATS from "@/lib/sk-district-seats.json";

/** Prehľadová mapa okresov SR podľa modelu ALADIN (denné hodnoty pre okresné mestá). */

type Field = "tmax" | "tmin" | "precip" | "snow" | "gust";

const TEMP: Array<[number, string]> = [
  [-99, "#5f3dc4"],
  [-20, "#7048e8"],
  [-16, "#4263eb"],
  [-12, "#1c7ed6"],
  [-8, "#339af0"],
  [-4, "#74c0fc"],
  [-2, "#a5d8ff"],
  [0, "#c3fae8"],
  [2, "#96f2d7"],
  [4, "#8ce99a"],
  [8, "#c0eb75"],
  [12, "#ffec99"],
  [16, "#ffd43b"],
  [20, "#ffa94d"],
  [24, "#ff922b"],
  [28, "#fa5252"],
  [32, "#e03131"],
  [36, "#a61e4d"],
];

const FIELDS: Record<
  Field,
  { label: string; unit: string; digits: number; classes: Array<[number, string]> }
> = {
  tmax: { label: "Max. teplota", unit: "°C", digits: 0, classes: TEMP },
  tmin: { label: "Min. teplota", unit: "°C", digits: 0, classes: TEMP },
  precip: {
    label: "Zrážky",
    unit: "mm",
    digits: 1,
    classes: [
      [0.1, "#d0ebff"],
      [1, "#a5d8ff"],
      [2, "#74c0fc"],
      [5, "#4dabf7"],
      [10, "#1c7ed6"],
      [20, "#7048e8"],
      [30, "#ae3ec9"],
      [50, "#e64980"],
    ],
  },
  snow: {
    label: "Nový sneh",
    unit: "cm",
    digits: 1,
    classes: [
      [0.5, "#e7f5ff"],
      [1, "#d0ebff"],
      [2, "#a5d8ff"],
      [5, "#74c0fc"],
      [10, "#4dabf7"],
      [15, "#9775fa"],
      [20, "#845ef7"],
      [30, "#be4bdb"],
      [50, "#e64980"],
    ],
  },
  gust: {
    label: "Nárazy vetra",
    unit: "km/h",
    digits: 0,
    classes: [
      [30, "#d3f9d8"],
      [40, "#8ce99a"],
      [50, "#ffe066"],
      [60, "#ffa94d"],
      [70, "#ff6b6b"],
      [80, "#e03131"],
      [90, "#c2255c"],
      [100, "#862e9c"],
    ],
  },
};

const W = 1000;
const COS = Math.cos((48.7 * Math.PI) / 180);

function colorOf(field: Field, v: number | null | undefined): string | null {
  if (v == null) return null;
  let c: string | null = null;
  for (const [b, col] of FIELDS[field].classes) if (v >= b) c = col;
  return c;
}

function num(v: number, digits: number): string {
  const s = Math.abs(v).toFixed(digits).replace(".", ",");
  return v < 0 && /[1-9]/.test(s) ? `−${s}` : s;
}

function dayLabel(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
  });
}

function useGeo() {
  const [g, setG] = useState<FeatureCollection | null>(null);
  useEffect(() => {
    let cancel = false;
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then((d: FeatureCollection) => !cancel && setG(d))
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, []);
  return g;
}

export default function DistrictOverviewMap({
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (name: string) => void;
}) {
  const geo = useGeo();
  const { data } = useQuery({
    queryKey: ["aladin-districts"],
    queryFn: fetchAladinDistricts,
    staleTime: 15 * 60_000,
  });
  const [field, setField] = useState<Field>("tmax");
  const [dayIdx, setDayIdx] = useState(0);
  const [hover, setHover] = useState<string | null>(null);

  const dates = useMemo(
    () => [...new Set(data?.districts.flatMap((d) => d.days.map((x) => x.date)) ?? [])].sort(),
    [data],
  );
  const date = dates[Math.min(dayIdx, dates.length - 1)];
  const values = useMemo(() => {
    const out = new Map<string, number>();
    for (const d of data?.districts ?? []) {
      const day = d.days.find((x) => x.date === date);
      const v = day?.[field];
      if (typeof v === "number") out.set(d.name, v);
    }
    return out;
  }, [data, date, field]);

  const shape = useMemo(() => {
    if (!geo) return null;
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity;
    const visit = (ring: Position[]) => {
      for (const p of ring) {
        const lon = p[0] ?? 0,
          lat = p[1] ?? 0;
        x0 = Math.min(x0, lon);
        x1 = Math.max(x1, lon);
        y0 = Math.min(y0, lat);
        y1 = Math.max(y1, lat);
      }
    };
    for (const f of geo.features) {
      const g = f.geometry;
      if (g.type === "Polygon") g.coordinates.forEach(visit);
      else if (g.type === "MultiPolygon") g.coordinates.flat().forEach(visit);
    }
    const k = W / ((x1 - x0) * COS);
    const px = (lon: number) => (lon - x0) * COS * k;
    const py = (lat: number) => (y1 - lat) * k;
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
      height: Math.round((y1 - y0) * k),
      paths: geo.features.map((f) => ({
        name: String(f.properties?.["name"] ?? ""),
        d: path(f.geometry),
      })),
      // čísla len pri okresných mestách mimo mestských okresov (BA I–V, KE I–IV by sa prekrývali)
      labels: (SEATS as Array<{ name: string; lat: number; lon: number }>)
        .filter((s) => !/^(Bratislava|Košice) [IV]+$/.test(s.name))
        .map((s) => ({ name: s.name, x: px(s.lon), y: py(s.lat) })),
    };
  }, [geo]);

  if (!data || !dates.length) return null;
  const spec = FIELDS[field];
  const focus = hover ?? selected;
  const focusVal = focus ? values.get(focus) : undefined;
  const runLabel = new Date(data.run).toLocaleString("sk-SK", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

  return (
    <section className="mb-6 rounded-xl border border-border bg-card/60 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Prehľad okresov – model ALADIN</h2>
        <span className="text-xs text-muted-foreground">beh {runLabel} · klikni na okres</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Veličina">
        {(Object.keys(FIELDS) as Field[]).map((f) => (
          <Button
            key={f}
            size="sm"
            variant={f === field ? "default" : "outline"}
            aria-pressed={f === field}
            onClick={() => setField(f)}
          >
            {FIELDS[f].label}
          </Button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Deň">
        {dates.map((d, i) => (
          <Button
            key={d}
            size="sm"
            variant={d === date ? "secondary" : "ghost"}
            aria-pressed={d === date}
            onClick={() => setDayIdx(i)}
          >
            {dayLabel(d)}
          </Button>
        ))}
      </div>

      {shape ? (
        <svg
          viewBox={`0 0 ${W} ${shape.height}`}
          className="mt-3 h-auto w-full"
          role="img"
          aria-label={`${spec.label} podľa okresov, ${dayLabel(date!)}`}
        >
          {shape.paths.map((p) => {
            const fill = colorOf(field, values.get(p.name));
            const active = p.name === selected;
            return (
              <path
                key={p.name}
                d={p.d}
                fill={fill ?? "transparent"}
                fillOpacity={fill ? 0.85 : 0}
                stroke={active ? "#ffffff" : "rgba(15,23,42,0.7)"}
                strokeWidth={active ? 3 : 1}
                className="cursor-pointer transition-opacity hover:opacity-80"
                onMouseEnter={() => setHover(p.name)}
                onMouseLeave={() => setHover(null)}
                onClick={() => onSelect(p.name)}
              >
                <title>
                  {p.name}
                  {values.has(p.name)
                    ? `: ${num(values.get(p.name)!, spec.digits)} ${spec.unit}`
                    : ""}
                </title>
              </path>
            );
          })}
          {shape.labels.map((l) => {
            const v = values.get(l.name);
            if (
              v == null ||
              (field !== "tmax" && field !== "tmin" && v < FIELDS[field].classes[0]![0])
            )
              return null;
            return (
              <text
                key={l.name}
                x={l.x}
                y={l.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={15}
                fontWeight={600}
                fill="#0b1020"
                pointerEvents="none"
              >
                {num(v, field === "precip" || field === "snow" ? (v < 10 ? 1 : 0) : 0)}
              </text>
            );
          })}
        </svg>
      ) : (
        <div className="mt-3 h-64 animate-pulse rounded-lg bg-card/40" />
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="min-h-4 font-medium">
          {focus
            ? `${focus}: ${focusVal != null ? `${num(focusVal, spec.digits)} ${spec.unit}` : "bez dát"}`
            : ""}
        </span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
          {spec.classes
            .filter(([b]) => b > -99)
            .map(([b, c]) => (
              <span key={b} className="inline-flex items-center gap-1">
                <span className="inline-block h-3 w-3 rounded-sm" style={{ background: c }} />
                {num(b, b % 1 ? 1 : 0)}
              </span>
            ))}
          <span>{spec.unit}</span>
        </span>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Hodnoty pre okresné mestá z modelu ALADIN 2,3 km © ČHMÚ – automatický výstup, neočistené
        dáta bez zásahu meteorológa. Zobrazené sú len celé dni, ktoré beh modelu pokrýva.
      </p>
    </section>
  );
}
