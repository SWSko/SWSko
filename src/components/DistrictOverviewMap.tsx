import NeighborBackdrop from "@/components/NeighborBackdrop";
import { logError } from "@/lib/log-error";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GeoJSON, MapContainer, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FeatureCollection } from "geojson";
import { Button } from "@/components/ui/button";
import HeatLayer, { HEAT_SCALES, type HeatPoint, type HeatStops } from "@/components/HeatLayer";
import { SkBorder } from "@/components/LockToBounds";
import { fetchOwnDistricts, type OwnModelId } from "@/lib/district-forecast.data";
import SEATS from "@/lib/sk-district-seats.json";

/** Prehľadová heat mapa SR podľa ICON-EU, prípadne ALADIN (plocha z denných hodnôt okresných miest). */

type Field = "tmax" | "tmin" | "precip" | "snow" | "gust";

const FIELDS: Record<Field, { label: string; unit: string; stops: HeatStops }> = {
  tmax: { label: "Max. teplota", unit: "°C", stops: HEAT_SCALES.temp },
  tmin: { label: "Min. teplota", unit: "°C", stops: HEAT_SCALES.temp },
  precip: { label: "Zrážky", unit: "mm", stops: HEAT_SCALES.precip },
  snow: { label: "Nový sneh", unit: "cm", stops: HEAT_SCALES.snow },
  gust: { label: "Nárazy vetra", unit: "km/h", stops: HEAT_SCALES.wind },
};

/** Krajské mestá – čísla pre orientáciu (všetky okresy by sa prekrývali). */
const LABELED = new Set([
  "Bratislava I",
  "Trnava",
  "Nitra",
  "Trenčín",
  "Žilina",
  "Banská Bystrica",
  "Prešov",
  "Košice I",
  "Poprad",
  "Lučenec",
  "Komárno",
  "Humenné",
  "Liptovský Mikuláš",
  "Rožňava",
]);

const SEAT_LIST = SEATS as Array<{ name: string; lat: number; lon: number }>;

function num(v: number, digits: number): string {
  const s = Math.abs(v).toFixed(digits).replace(".", ",");
  return v < 0 && /[1-9]/.test(s) ? `−${s}` : s;
}

const digitsFor = (field: Field, v: number) =>
  (field === "precip" || field === "snow") && v < 10 ? 1 : 0;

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
      .catch(logError("DistrictOverviewMap"));
    return () => {
      cancel = true;
    };
  }, []);
  return g;
}

/** Statická mapa – vždy celé Slovensko, aj po zmene veľkosti. */
function FitSk({ geo }: { geo: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const b = L.geoJSON(geo).getBounds();
    const fit = () => map.fitBounds(b, { padding: [6, 6], animate: false });
    fit();
    map.on("resize", fit);
    return () => {
      map.off("resize", fit);
    };
  }, [map, geo]);
  return null;
}

function gradient(stops: HeatStops): string {
  const lo = stops[0]![0];
  const hi = stops[stops.length - 1]![0];
  return `linear-gradient(to right, ${stops.map(([v, c]) => `${c} ${(((v - lo) / (hi - lo)) * 100).toFixed(1)}%`).join(", ")})`;
}

export default function DistrictOverviewMap({ selected }: { selected: string | null }) {
  const geo = useGeo();
  const { data: own } = useQuery({
    queryKey: ["own-districts"],
    queryFn: fetchOwnDistricts,
    staleTime: 15 * 60_000,
  });
  const [modelId, setModelId] = useState<OwnModelId>("icon-eu");
  const source = own?.find((x) => x.model.id === modelId) ?? own?.[0];
  const data = source?.data;
  const [field, setField] = useState<Field>("tmax");
  const [dayIdx, setDayIdx] = useState(0);

  const dates = useMemo(
    () => [...new Set(data?.districts.flatMap((d) => d.days.map((x) => x.date)) ?? [])].sort(),
    [data],
  );
  const date = dates[Math.min(dayIdx, dates.length - 1)];
  const values = useMemo(() => {
    const out = new Map<string, number>();
    for (const d of data?.districts ?? []) {
      const v = d.days.find((x) => x.date === date)?.[field];
      if (typeof v === "number") out.set(d.name, v);
    }
    return out;
  }, [data, date, field]);
  const points = useMemo<HeatPoint[]>(
    () =>
      SEAT_LIST.filter((s) => values.has(s.name)).map((s) => ({
        lat: s.lat,
        lon: s.lon,
        v: values.get(s.name)!,
      })),
    [values],
  );

  if (!data || !dates.length) return null;
  const spec = FIELDS[field];
  const lo = spec.stops[0]![0];
  const hi = spec.stops[spec.stops.length - 1]![0];
  const runLabel = new Date(data.run).toLocaleString("sk-SK", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
  const label = (name: string, strong: boolean) => {
    const v = values.get(name);
    if (v == null) return null;
    const seat = SEAT_LIST.find((s) => s.name === name)!;
    const text = `${num(v, digitsFor(field, v))}`;
    return (
      <Marker
        key={`${name}-${strong}`}
        position={[seat.lat, seat.lon]}
        interactive={false}
        keyboard={false}
        icon={L.divIcon({
          className: "",
          html: `<span style="display:inline-block;transform:translate(-50%,-50%);padding:${strong ? "2px 6px" : "0 4px"};border-radius:6px;font:${strong ? 800 : 700} ${strong ? 13 : 11}px system-ui,sans-serif;color:#0b1020;background:rgba(255,255,255,${strong ? 0.95 : 0.75});${strong ? "box-shadow:0 0 0 2px #0b1020;" : ""}white-space:nowrap">${strong ? `${name.replace(/ I$/, "")} ` : ""}${text}</span>`,
          iconSize: [0, 0],
        })}
      />
    );
  };

  return (
    <section className="rounded-xl border border-border bg-card/60 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          Prehľad Slovenska – model {source!.model.short.split(" ")[0]}
        </h2>
        <div className="flex items-center gap-2">
          {own!.length > 1
            ? own!.map((x) => (
                <Button
                  key={x.model.id}
                  size="sm"
                  variant={x.model.id === source!.model.id ? "default" : "outline"}
                  aria-pressed={x.model.id === source!.model.id}
                  onClick={() => setModelId(x.model.id)}
                >
                  {x.model.short.split(" ")[0]}
                </Button>
              ))
            : null}
          <span className="text-xs text-muted-foreground">beh {runLabel}</span>
        </div>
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

      <div
        className="relative mt-3 h-[260px] w-full overflow-hidden rounded-lg sm:h-[380px]"
        aria-label={`${spec.label} na Slovensku, ${dayLabel(date!)}`}
        role="img"
      >
        {geo ? (
          <MapContainer
            center={[48.7, 19.5]}
            zoom={7}
            zoomSnap={0.1}
            zoomControl={false}
            attributionControl={false}
            dragging={false}
            scrollWheelZoom={false}
            doubleClickZoom={false}
            touchZoom={false}
            boxZoom={false}
            keyboard={false}
            style={{ height: "100%", width: "100%", background: "transparent" }}
          >
            <NeighborBackdrop />
            <FitSk geo={geo} />
            {points.length ? (
              <HeatLayer
                key={`${field}-${date}`}
                points={points}
                clip={geo}
                stops={spec.stops}
                opacity={0.85}
                power={2}
              />
            ) : null}
            <GeoJSON
              data={geo}
              interactive={false}
              style={() => ({ color: "rgba(15,23,42,0.35)", weight: 0.6, fill: false })}
            />
            <SkBorder />
            {SEAT_LIST.filter((s) => LABELED.has(s.name) && s.name !== selected).map((s) =>
              label(s.name, false),
            )}
            {selected ? label(selected, true) : null}
          </MapContainer>
        ) : (
          <div className="h-full animate-pulse" />
        )}
      </div>

      <div className="mt-2">
        <div className="h-2.5 rounded-full" style={{ background: gradient(spec.stops) }} />
        <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
          <span>{num(lo, 0)}</span>
          <span>{spec.unit}</span>
          <span>{num(hi, 0)}+</span>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Plocha je dopočítaná z hodnôt pre okresné mestá modelu {source!.model.short} – automatický
        výstup, neočistené dáta bez zásahu meteorológa. Na horách môže byť skutočnosť výrazne iná.
        Zobrazené sú len celé dni, ktoré beh modelu pokrýva.
      </p>
    </section>
  );
}
