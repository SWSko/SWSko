import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getForecast3d } from "@/lib/forecast3d.functions";

const DAYS = ["Ne", "Po", "Ut", "St", "Št", "Pi", "So"];

function codeInfo(code: number): { emoji: string; label: string } {
  if (code === 0) return { emoji: "☀️", label: "jasno" };
  if (code <= 2) return { emoji: "🌤️", label: "polojasno" };
  if (code === 3) return { emoji: "☁️", label: "oblačno" };
  if (code <= 48) return { emoji: "🌫️", label: "hmla" };
  if (code <= 57) return { emoji: "🌦️", label: "mrholenie" };
  if (code <= 67) return { emoji: "🌧️", label: "dážď" };
  if (code <= 77) return { emoji: "🌨️", label: "sneženie" };
  if (code <= 82) return { emoji: "🌧️", label: "prehánky" };
  if (code <= 86) return { emoji: "🌨️", label: "snehové prehánky" };
  return { emoji: "⛈️", label: "búrky" };
}

/** Orientačná 3-dňová predpoveď pre zadané súradnice (zdroj Open-Meteo / ICON). */
export default function ForecastStrip({ lat, lon }: { lat: number; lon: number }) {
  const fetchForecast = useServerFn(getForecast3d);
  const { data } = useQuery({
    queryKey: ["forecast3d", Math.round(lat * 20) / 20, Math.round(lon * 20) / 20],
    queryFn: () => fetchForecast({ data: { lat, lon } }),
    staleTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (!data?.length) return null;

  return (
    <div className="mt-3">
      <p className="mb-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
        Orientačná predpoveď na 3 dni
      </p>
      <div className="grid grid-cols-3 gap-2">
        {data.map((d, i) => {
          const info = codeInfo(d.code);
          const date = new Date(`${d.date}T12:00:00`);
          return (
            <div key={d.date} className="rounded-lg border border-border/60 bg-background/40 p-2 text-center">
              <p className="text-[11px] text-muted-foreground">
                {i === 0 ? "Dnes" : `${DAYS[date.getDay()]} ${date.getDate()}.${date.getMonth() + 1}.`}
              </p>
              <p className="text-xl leading-tight" title={info.label} aria-label={info.label}>
                {info.emoji}
              </p>
              <p className="text-sm font-semibold text-foreground">
                {Math.round(d.tMax)}° <span className="text-xs font-normal text-muted-foreground">/ {Math.round(d.tMin)}°</span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                {d.precipProb !== null ? `${d.precipProb} %` : `${d.precipMm.toFixed(1)} mm`}
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">Zdroj: Open-Meteo (model ICON / DWD)</p>
    </div>
  );
}
