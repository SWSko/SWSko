import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import StationValueMap, { type StationMapPoint } from "@/components/StationValueMap";
import { fmt1 } from "@/lib/format-num";
import { colorAt, HEAT_SCALES, type HeatKind } from "@/lib/heat";
import { isMountainStation } from "@/lib/shmu-stations";
import type { DayStation } from "@/lib/weather-days";
import { getDayStations } from "@/lib/weather-days.functions";

type Field = "tmax" | "tmin" | "rain" | "gust";

const FIELDS: Array<{ id: Field; label: string; unit: string; heat: HeatKind }> = [
  { id: "tmax", label: "Max. teplota", unit: "°C", heat: "temp" },
  { id: "tmin", label: "Min. teplota", unit: "°C", heat: "temp" },
  { id: "rain", label: "Zrážky", unit: "mm", heat: "precip" },
  { id: "gust", label: "Nárazy vetra", unit: "km/h", heat: "wind" },
];

/** Pri menej staniciach by dopočítaná plocha zavádzala. */
const MIN_STATIONS = 30;

/** Mapa Slovenska z nameraných hodnôt staníc za jeden deň archívu. */
export default function ArchiveDayMap({ day }: { day: string }) {
  const fetchStations = useServerFn(getDayStations);
  const { data, isPending, error } = useQuery({
    queryKey: ["day-stations", day],
    queryFn: () => fetchStations({ data: { day } }),
    staleTime: 60 * 60_000,
  });
  const [field, setField] = useState<Field>("tmax");
  const stations = data ?? [];
  const available = FIELDS.filter(
    (f) => stations.filter((s) => s[f.id] != null).length >= MIN_STATIONS,
  );
  const spec = available.find((f) => f.id === field) ?? available[0];
  if (error || (!isPending && !spec)) {
    return (
      <p className="mt-4 rounded-xl border border-border/60 bg-card/50 p-4 text-sm text-muted-foreground">
        {error
          ? "Mapu dňa sa nepodarilo načítať. Skús to o chvíľu znova."
          : "Za tento deň nemáme dosť meraní na mapu."}
      </p>
    );
  }
  const stops = HEAT_SCALES[spec?.heat ?? "temp"];
  const withValue = spec
    ? stations.flatMap((s: DayStation) => {
        const v = s[spec.id];
        return v == null ? [] : [{ ...s, v }];
      })
    : [];
  const text = (v: number) => (spec?.id === "gust" ? String(v) : fmt1(v));
  const points: StationMapPoint[] = withValue.map((s) => ({
    id: String(s.id),
    name: s.name,
    lat: s.lat,
    lon: s.lon,
    color: `rgb(${colorAt(stops, s.v).join(",")})`,
    html: `<span style="font-weight:800;white-space:nowrap">${text(s.v)}</span>`,
    value: `${text(s.v)} ${spec!.unit}`,
    priority: spec!.id === "tmin" ? -s.v : s.v,
  }));
  return (
    <section className="mt-4 rounded-xl border border-border/60 bg-card/50 p-4">
      <h2 className="text-sm font-semibold">Mapa dňa</h2>
      <div className="my-3 flex flex-wrap gap-1.5" role="group" aria-label="Čo zobraziť na mape">
        {available.map((f) => (
          <Button
            key={f.id}
            size="sm"
            variant={f.id === spec?.id ? "default" : "outline"}
            aria-pressed={f.id === spec?.id}
            onClick={() => setField(f.id)}
          >
            {f.label}
          </Button>
        ))}
      </div>
      <StationValueMap
        points={points}
        loading={isPending}
        heat={{
          kind: spec?.heat ?? "temp",
          // hrebene by zafarbili aj doliny okolo seba; ich čísla na mape ostávajú
          points: withValue
            .filter((s) => !isMountainStation(s.name))
            .map((s) => ({ lat: s.lat, lon: s.lon, v: s.v })),
        }}
        footer={
          <p className="text-xs text-muted-foreground">
            Namerané na staniciach SHMÚ, plocha medzi nimi je dopočítaná. Mapa ukazuje aj horské
            stanice, tie do súhrnu vyššie nerátame.
            {available.some((f) => f.id === "rain")
              ? ""
              : " Zrážky a vietor ukladáme od 28. 12. 2026."}
          </p>
        }
      />
    </section>
  );
}
