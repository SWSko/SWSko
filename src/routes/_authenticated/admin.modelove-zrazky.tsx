import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { FeatureCollection, Geometry, Position } from "geojson";
import { contours } from "d3-contour";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  COLS,
  GRID,
  PLATE,
  PRECIP_BANDS,
  PRECIP_MODELS,
  ROWS,
  bandColor,
  fetchModel,
  gridPoints,
  meanGrids,
  sumGrid,
  type ModelId,
} from "@/lib/model-precip";

export const Route = createFileRoute("/_authenticated/admin/modelove-zrazky")({
  component: ModelPrecipPage,
  head: () => ({
    meta: [
      { title: "Modelové úhrny zrážok | Administrácia SWS" },
      {
        name: "description",
        content: "Predpokladaný úhrn zrážok za 24 a 48 hodín podľa jednotlivých modelov.",
      },
    ],
  }),
});

type Sel = ModelId | "mean";
type Result = { sums: Array<number | null>; from: string; to: string };

// projekcia
const W = 1000;
const K = W / ((GRID.lon1 - GRID.lon0) * Math.cos((48.7 * Math.PI) / 180));
const H = Math.round((GRID.lat1 - GRID.lat0) * K);
const px = (lon: number) => (lon - GRID.lon0) * Math.cos((48.7 * Math.PI) / 180) * K;
const py = (lat: number) => (GRID.lat1 - lat) * K;

function ringPath(ring: Position[]) {
  return (
    ring.map((p, i) => `${i ? "L" : "M"}${px(p[0]!).toFixed(1)},${py(p[1]!).toFixed(1)}`).join("") +
    "Z"
  );
}
function geomPath(g: Geometry): string {
  if (g.type === "Polygon") return g.coordinates.map(ringPath).join("");
  if (g.type === "MultiPolygon") return g.coordinates.flat().map(ringPath).join("");
  return "";
}
function centroid(g: Geometry): [number, number] {
  const ring =
    g.type === "Polygon"
      ? g.coordinates[0]!
      : g.type === "MultiPolygon"
        ? g.coordinates[0]![0]!
        : [];
  let x = 0,
    y = 0;
  ring.forEach((p) => {
    x += p[0]!;
    y += p[1]!;
  });
  return [x / ring.length, y / ring.length];
}

const UP = 4; // zjemnenie mriežky
function upsample(sums: Array<number | null>) {
  const w = (COLS - 1) * UP + 1,
    h = (ROWS - 1) * UP + 1;
  const out = new Array<number>(w * h);
  const at = (r: number, c: number) => sums[r * COLS + c] ?? NaN;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const r = y / UP,
        c = x / UP;
      const r0 = Math.min(Math.floor(r), ROWS - 2),
        c0 = Math.min(Math.floor(c), COLS - 2);
      const fr = r - r0,
        fc = c - c0;
      out[(h - 1 - y) * w + x] =
        at(r0, c0) * (1 - fr) * (1 - fc) +
        at(r0, c0 + 1) * (1 - fr) * fc +
        at(r0 + 1, c0) * fr * (1 - fc) +
        at(r0 + 1, c0 + 1) * fr * fc;
    }
  return { w, h, out };
}

const fmt = (iso: string) => {
  if (!iso) return "";
  const [d, t] = iso.split("T");
  const [y, m, dd] = d!.split("-");
  return `${Number(dd)}. ${Number(m)}. ${y} ${t}`;
};

function ModelPrecipPage() {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [sel, setSel] = useState<Sel>("icon_eu");
  const [hours, setHours] = useState<24 | 48>(24);
  const [raw, setRaw] = useState<Partial<Record<ModelId, Awaited<ReturnType<typeof fetchModel>>>>>(
    {},
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNums, setShowNums] = useState(false);
  const [pick, setPick] = useState<number | null>(null);

  useEffect(() => {
    fetch("/data/sk-districts.geojson")
      .then((r) => r.json())
      .then(setGeo)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const need = (sel === "mean" ? PRECIP_MODELS.map((m) => m.id) : [sel]).filter((id) => !raw[id]);
    if (!need.length) return;
    let cancel = false;
    setLoading(true);
    setError(null);
    (async () => {
      const failed: string[] = [];
      for (const id of need) {
        try {
          const d = await fetchModel(id);
          if (!cancel) setRaw((p) => ({ ...p, [id]: d }));
        } catch {
          failed.push(PRECIP_MODELS.find((m) => m.id === id)!.label);
        }
      }
      if (!cancel) {
        if (failed.length) setError(`Nenačítalo sa: ${failed.join(", ")}. Skús o pár minút.`);
        setLoading(false);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [sel, raw]);

  const perModel = useMemo(() => {
    const out: Partial<Record<ModelId, Result>> = {};
    for (const m of PRECIP_MODELS) {
      const d = raw[m.id];
      if (d) out[m.id] = sumGrid(d, hours);
    }
    return out;
  }, [raw, hours]);

  const current: Result | null = useMemo(() => {
    if (sel !== "mean") return perModel[sel] ?? null;
    const list = Object.values(perModel);
    if (!list.length) return null;
    return { sums: meanGrids(list.map((r) => r!.sums)), from: list[0]!.from, to: list[0]!.to };
  }, [sel, perModel]);

  const bands = useMemo(() => {
    if (!current) return [];
    const { w, h, out } = upsample(current.sums);
    const gen = contours()
      .size([w, h])
      .thresholds(PRECIP_BANDS.map((b) => b.min || -1));
    return gen(out).map((c, i) => ({
      color: PRECIP_BANDS[i]!.color,
      d: c.coordinates
        .flat()
        .map(
          (ring) =>
            ring
              .map(([x, y], j) => {
                const lon = GRID.lon0 + (x! / UP) * GRID.dLon;
                const lat = GRID.lat0 + ((h - y!) / UP) * GRID.dLat;
                return `${j ? "L" : "M"}${px(lon).toFixed(1)},${py(lat).toFixed(1)}`;
              })
              .join("") + "Z",
        )
        .join(""),
    }));
  }, [current]);

  const points = useMemo(() => gridPoints(), []);
  const districts = useMemo(
    () =>
      geo?.features.map((f) => ({
        name: String(f.properties?.["name"]),
        d: geomPath(f.geometry),
        c: centroid(f.geometry),
      })) ?? [],
    [geo],
  );
  const outline = districts.map((d) => d.d).join("");

  const stats = (r?: Result | null) => {
    if (!r) return null;
    const vals = r.sums
      .map((v, i) => ({ v, i }))
      .filter((x): x is { v: number; i: number } => x.v != null);
    if (!vals.length) return null;
    const best = vals.reduce((a, b) => (b.v > a.v ? b : a));
    return {
      max: best.v,
      at: points[best.i]!,
      avg: vals.reduce((s, x) => s + x.v, 0) / vals.length,
    };
  };
  const nearestDistrict = (lat: number, lon: number) =>
    districts.reduce<{ n: string; d: number }>(
      (a, d) => {
        const dd = (d.c[0] - lon) ** 2 + (d.c[1] - lat) ** 2;
        return dd < a.d ? { n: d.name, d: dd } : a;
      },
      { n: "", d: Infinity },
    ).n;
  const st = stats(current);

  const onClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    let best = 0,
      bd = Infinity;
    points.forEach((p, i) => {
      const d = (px(p.lon) - x) ** 2 + (py(p.lat) - y) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    setPick(best);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Modelové úhrny zrážok</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Predpokladaný úhrn zrážok podľa jednotlivých modelov (Open-Meteo).
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {PRECIP_MODELS.map((m) => (
          <Button
            key={m.id}
            size="sm"
            variant={sel === m.id ? "default" : "outline"}
            onClick={() => setSel(m.id)}
          >
            {m.label}
          </Button>
        ))}
        <Button
          size="sm"
          variant={sel === "mean" ? "default" : "outline"}
          onClick={() => setSel("mean")}
        >
          Priemer modelov
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {([24, 48] as const).map((h) => (
          <Button
            key={h}
            size="sm"
            variant={hours === h ? "default" : "outline"}
            onClick={() => setHours(h)}
          >
            {h} h
          </Button>
        ))}
        <Button
          size="sm"
          variant={showNums ? "default" : "outline"}
          onClick={() => setShowNums((v) => !v)}
        >
          Čísla v mm
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!current}
          onClick={() => {
            if (!current) return;
            const label =
              sel === "mean"
                ? `Priemer ${Object.keys(perModel).length} modelov`
                : (PRECIP_MODELS.find((m) => m.id === sel)?.label ?? "");
            void exportPrecipImage({
              W,
              H,
              label,
              hours,
              from: fmt(current.from),
              to: fmt(current.to),
            });
          }}
        >
          Stiahnuť obrázok
        </Button>
        {loading ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Načítavam…
          </span>
        ) : null}
        {error ? <span className="text-xs text-destructive">{error}</span> : null}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-map-surface p-3">
        <div className="flex flex-wrap items-start justify-between gap-4 px-2">
          <div>
            <div className="text-lg font-extrabold uppercase tracking-wide">Predpoveď zrážok</div>
            <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm font-semibold">
              {PRECIP_BANDS.map((b) => (
                <span key={b.min} className="flex items-center gap-2">
                  <span
                    className="inline-block h-4 w-6 rounded-full"
                    style={{ backgroundColor: b.color }}
                  />
                  {b.label}
                </span>
              ))}
            </div>
          </div>
          {current ? (
            <div className="text-right text-sm font-bold">
              <div>Od {fmt(current.from)}</div>
              <div>Do {fmt(current.to)}</div>
              <div className="mt-1 text-xs font-normal text-muted-foreground">
                {sel === "mean"
                  ? `Priemer ${Object.keys(perModel).length} modelov`
                  : PRECIP_MODELS.find((m) => m.id === sel)?.label}
              </div>
            </div>
          ) : null}
        </div>
        <svg
          id="model-precip-svg"
          viewBox={`0 0 ${W} ${H}`}
          className="mt-2 w-full cursor-crosshair"
          onClick={onClick}
        >
          <defs>
            <clipPath id="sk-clip">
              <path d={outline} />
            </clipPath>
          </defs>
          <path d={outline} fill="var(--muted)" opacity={0.4} />
          <g clipPath="url(#sk-clip)" opacity={0.88}>
            {bands.map((b, i) => (
              <path key={i} d={b.d} fill={b.color} />
            ))}
          </g>
          {districts.map((d) => (
            <path
              key={d.name}
              d={d.d}
              fill="none"
              stroke="#000"
              strokeWidth={0.8}
              strokeOpacity={0.7}
            />
          ))}
          <path d={outline} fill="none" stroke="#000" strokeWidth={2.2} />
          {districts
            .filter((d) => PLATE[d.name])
            .map((d) => (
              <text
                key={d.name}
                x={px(d.c[0])}
                y={py(d.c[1])}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="#000"
              >
                {PLATE[d.name]}
              </text>
            ))}
          {showNums && current
            ? points.map((p, i) => {
                const v = current.sums[i];
                return v == null ? null : (
                  <text
                    key={i}
                    x={px(p.lon)}
                    y={py(p.lat) + 14}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={800}
                    fill="#fff"
                    stroke="#000"
                    strokeWidth={2.5}
                    paintOrder="stroke"
                  >
                    {v >= 10 ? Math.round(v) : v.toFixed(1)}
                  </text>
                );
              })
            : null}
          {pick != null ? (
            <circle
              cx={px(points[pick]!.lon)}
              cy={py(points[pick]!.lat)}
              r={5}
              fill="#fff"
              stroke="#000"
              strokeWidth={2}
            />
          ) : null}
        </svg>
        {st ? (
          <p className="px-2 text-sm text-muted-foreground">
            Najviac <strong className="text-foreground">{st.max.toFixed(1)} mm</strong> (okolie:{" "}
            {nearestDistrict(st.at.lat, st.at.lon)}) · priemer za SR {st.avg.toFixed(1)} mm
          </p>
        ) : null}
      </div>

      {pick != null ? (
        <div className="mt-3 rounded-xl border border-border bg-card/60 p-3 text-sm">
          <div className="font-semibold">
            Bod {points[pick]!.lat.toFixed(2)}° s. š., {points[pick]!.lon.toFixed(2)}° v. d. (
            {nearestDistrict(points[pick]!.lat, points[pick]!.lon)}) — {hours} h
          </div>
          <div className="mt-1 flex flex-wrap gap-3">
            {PRECIP_MODELS.map((m) => {
              const v = perModel[m.id]?.sums[pick];
              return (
                <span key={m.id}>
                  {m.label}:{" "}
                  <strong style={{ color: v != null ? bandColor(v) : undefined }}>
                    {v == null ? "–" : `${v.toFixed(1)} mm`}
                  </strong>
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-card/60 text-left text-muted-foreground">
            <tr>
              <th className="p-2">Model ({hours} h)</th>
              <th className="p-2">Max</th>
              <th className="p-2">Kde</th>
              <th className="p-2">Priemer SR</th>
            </tr>
          </thead>
          <tbody>
            {PRECIP_MODELS.map((m) => {
              const s = stats(perModel[m.id]);
              return (
                <tr key={m.id} className="border-t border-border">
                  <td className="p-2 font-medium">{m.label}</td>
                  <td className="p-2">
                    {s ? (
                      `${s.max.toFixed(1)} mm`
                    ) : (
                      <button className="text-primary underline" onClick={() => setSel(m.id)}>
                        načítať
                      </button>
                    )}
                  </td>
                  <td className="p-2">{s ? nearestDistrict(s.at.lat, s.at.lon) : ""}</td>
                  <td className="p-2">{s ? `${s.avg.toFixed(1)} mm` : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Ťukni na mapu pre úhrny všetkých načítaných modelov v danom mieste.
      </p>
    </div>
  );
}

async function exportPrecipImage(o: {
  W: number;
  H: number;
  label: string;
  hours: number;
  from: string;
  to: string;
}) {
  const svgEl = document.getElementById("model-precip-svg");
  if (!svgEl) return;
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(o.W));
  clone.setAttribute("height", String(o.H));
  clone
    .querySelectorAll("[fill='var(--muted)']")
    .forEach((el) => el.setAttribute("fill", "#3a4250"));
  clone.querySelectorAll("circle").forEach((el) => el.remove());
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }),
  );
  const img = new Image();
  img.src = url;
  await img.decode();
  const CW = 1600,
    top = 230,
    pad = 40;
  const mw = CW - pad * 2,
    mh = (mw * o.H) / o.W;
  const c = document.createElement("canvas");
  c.width = CW;
  c.height = top + mh + 70;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0b1220";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fff";
  g.font = "800 44px sans-serif";
  g.fillText("PREDPOVEĎ ZRÁŽOK", pad, 70);
  g.font = "600 26px sans-serif";
  g.fillStyle = "#cbd5e1";
  g.fillText(`${o.label} · úhrn za ${o.hours} h`, pad, 110);
  g.textAlign = "right";
  g.fillStyle = "#fff";
  g.font = "700 26px sans-serif";
  g.fillText(`Od ${o.from}`, CW - pad, 70);
  g.fillText(`Do ${o.to}`, CW - pad, 106);
  g.textAlign = "left";
  g.font = "700 22px sans-serif";
  const bw = (CW - pad * 2) / PRECIP_BANDS.length;
  PRECIP_BANDS.forEach((b, i) => {
    const x = pad + i * bw;
    g.fillStyle = b.color;
    g.beginPath();
    g.roundRect(x, 150, 34, 22, 11);
    g.fill();
    g.fillStyle = "#fff";
    g.fillText(b.label, x + 42, 169);
  });
  g.drawImage(img, pad, top, mw, mh);
  URL.revokeObjectURL(url);
  g.fillStyle = "#94a3b8";
  g.font = "500 20px sans-serif";
  g.fillText("Severe Weather Slovakia · swsko.sk · dáta Open-Meteo", pad, c.height - 28);
  c.toBlob((b) => {
    if (!b) return;
    const a = document.createElement("a");
    const u = URL.createObjectURL(b);
    a.href = u;
    a.download = `zrazky-${o.hours}h-${o.label.replace(/\W+/g, "-")}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
  }, "image/png");
}
