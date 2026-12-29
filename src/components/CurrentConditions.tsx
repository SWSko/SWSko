import { Droplets, Gauge, Sun, Thermometer, Waves, Wind } from "lucide-react";
import { useHourlyForecast } from "@/hooks/useHourlyForecast";
import type { CountryCode } from "@/lib/countries";
import { dirLabel } from "@/lib/wind-dir";

function fmt(value: number | null | undefined, unit: string, digits = 0): string {
  if (value == null) return "–";
  const text = Math.abs(value).toFixed(digits);
  return `${value < 0 && Number(text) !== 0 ? "−" : ""}${text} ${unit}`;
}

function uvLabel(uv: number | null): string {
  if (uv == null) return "–";
  const level =
    uv < 3
      ? "nízky"
      : uv < 6
        ? "stredný"
        : uv < 8
          ? "vysoký"
          : uv < 11
            ? "veľmi vysoký"
            : "extrémny";
  return `${uv.toFixed(0)} · ${level}`;
}

type Tile = { icon: typeof Thermometer; label: string; value: string; hint?: string };

/** Ako je teraz: teplota, vietor a ďalšie hodnoty v okrese. */
export default function CurrentConditions({
  okres,
  country = "SK",
}: {
  okres: string;
  country?: CountryCode;
}) {
  const { data, isLoading } = useHourlyForecast(okres, country);
  if (isLoading)
    return <div className="h-44 animate-pulse rounded-xl border border-border bg-card/40" />;
  if (!data) return null;

  const c = data.current;
  const tiles: Tile[] = [
    {
      icon: Thermometer,
      label: "Teplota",
      value: fmt(c.temp, "°C"),
      hint: `pocitovo ${fmt(c.apparent, "°C")}`,
    },
    {
      icon: Wind,
      label: "Vietor",
      value: fmt(c.wind, "km/h"),
      hint: `${c.windDir != null ? `${dirLabel(c.windDir)}, ` : ""}nárazy ${fmt(c.gust, "")}`,
    },
    { icon: Droplets, label: "Vlhkosť", value: fmt(c.humidity, "%") },
    { icon: Gauge, label: "Tlak", value: fmt(c.pressure, "hPa") },
    { icon: Waves, label: "Rosný bod", value: fmt(c.dewPoint, "°C") },
    { icon: Sun, label: "UV index", value: uvLabel(c.uvIndex), hint: "maximum dňa" },
  ];

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Teraz</h2>
      <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-xl border border-border bg-card/60 px-2.5 py-2 sm:px-3"
          >
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <tile.icon className="h-3.5 w-3.5" aria-hidden />
              {tile.label}
            </p>
            <p className="mt-0.5 whitespace-nowrap text-base font-bold sm:text-lg">{tile.value}</p>
            {tile.hint ? <p className="text-xs text-muted-foreground">{tile.hint}</p> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
