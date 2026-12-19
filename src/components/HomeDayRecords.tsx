import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Flame, Snowflake, Wind, Zap } from "lucide-react";
import { getDayRecords } from "@/lib/day-records.functions";
import { toKmh } from "@/lib/wind-constants";
import { useT } from "@/i18n";
import { fmtC } from "@/lib/format-num";

function timeText(iso: string | null): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("sk-SK", {
    timeZone: "Europe/Bratislava",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function Tile({
  icon: Icon,
  color,
  label,
  value,
  place,
  time,
}: {
  icon: typeof Flame;
  color: string;
  label: string;
  value: string;
  place?: string | null;
  time?: string | null;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card/60 p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <Icon className={`h-3.5 w-3.5 ${color}`} aria-hidden />
        {label}
      </p>
      <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
      <p className="truncate text-[11px] text-muted-foreground">
        {place ?? "—"}
        {time ? ` · ${time}` : ""}
      </p>
    </div>
  );
}

/** Pás s rekordmi dnešného dňa na Slovensku. */
export default function HomeDayRecords() {
  const t = useT();
  const fetchRecords = useServerFn(getDayRecords);
  const { data, isLoading } = useQuery({
    queryKey: ["day-records"],
    queryFn: () => fetchRecords(),
    staleTime: 5 * 60_000,
    refetchInterval: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  if (isLoading) {
    return (
      <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-hidden>
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-[86px] animate-pulse rounded-xl border border-border bg-card/40"
            />
          ))}
        </div>
      </section>
    );
  }

  if (!data) return null;
  const nothing = !data.maxTemp && !data.minTemp && !data.maxGust && data.strikes === 0;
  if (nothing) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6">
      <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{t("home.dayRecordsSk")}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {/* bez merania kartu nezobrazujeme (namiesto „—“) */}
        {data.maxTemp ? (
          <Tile
            icon={Flame}
            color="text-orange-400"
            label={t("home.highestTemp")}
            value={`${fmtC(data.maxTemp.value)}`}
            place={data.maxTemp.name}
            time={timeText(data.maxTemp.time)}
          />
        ) : null}
        {data.minTemp ? (
          <Tile
            icon={Snowflake}
            color="text-sky-400"
            label={t("home.lowestTemp")}
            value={`${fmtC(data.minTemp.value)}`}
            place={data.minTemp.name}
            time={timeText(data.minTemp.time)}
          />
        ) : null}
        {data.maxGust ? (
          <Tile
            icon={Wind}
            color="text-emerald-400"
            label={t("home.strongestGust")}
            value={`${Math.round(toKmh(data.maxGust.value))} km/h`}
            place={data.maxGust.name}
            time={timeText(data.maxGust.time)}
          />
        ) : null}
        <Tile
          icon={Zap}
          color="text-amber-400"
          label={t("home.lightningToday")}
          value={data.strikes.toLocaleString("sk-SK")}
          place={t("home.wholeCountry")}
        />
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">{t("home.tempsExcludeMountains")}</p>
    </section>
  );
}
