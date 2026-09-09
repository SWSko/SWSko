import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import { getSkDailyExtremes, getSkObservations } from "@/lib/observations.functions";
import { isExcludedFromTemp } from "@/lib/shmu-stations";
import { useT } from "@/i18n";

function hhmm(iso: string): string {
  return new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

export default function TempExtremes() {
  const t = useT();
  const fetchObs = useServerFn(getSkObservations);
  const fetchDaily = useServerFn(getSkDailyExtremes);

  const { data, isLoading } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    refetchInterval: 10 * 60_000,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const { data: daily } = useQuery({
    queryKey: ["sk-daily-extremes"],
    queryFn: () => fetchDaily(),
    refetchInterval: 10 * 60_000,
    staleTime: 5 * 60_000,
    retry: 2,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const readings = data ?? [];
  const sorted = readings.filter((r) => !isExcludedFromTemp(r.name)).sort((a, b) => b.temp - a.temp);
  const max = sorted[0];
  const min = sorted[sorted.length - 1];
  const obsTime = max && mounted ? new Date(max.obsTime) : null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          {t("home.extremes.title")}
        </h2>
        {obsTime && (
          <p className="text-xs text-muted-foreground">
            {t("home.extremes.measuredAt", {
              time: obsTime.toLocaleTimeString("sk-SK", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Europe/Bratislava",
              }),
            })}
          </p>
        )}
      </div>

      {!mounted || isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-xl border border-border bg-card p-5">
              <div className="h-4 w-40 animate-pulse rounded bg-muted" />
              <div className="mt-3 h-10 w-28 animate-pulse rounded bg-muted" />
              <div className="mt-2 h-4 w-32 animate-pulse rounded bg-muted" />
              <div className="mt-3 h-3 w-48 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : !max || !min ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          {t("home.extremes.dataError")}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <ArrowUp className="h-4 w-4 text-orange-400" />
                {t("home.extremes.highestNow")}
              </div>
              <p className="mt-3 text-4xl font-extrabold text-orange-400">
                {max.temp.toFixed(1)}°C
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{max.name}</p>
              {daily?.max && (
                <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                  {t("home.extremes.dailyMax")}
                  <span className="font-semibold text-foreground">
                    {daily.max.temp.toFixed(1)}°C
                  </span>
                  {t("home.extremes.at", { name: daily.max.name, time: hhmm(daily.max.time) })}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <ArrowDown className="h-4 w-4 text-sky-400" />
                {t("home.extremes.lowestNow")}
              </div>
              <p className="mt-3 text-4xl font-extrabold text-sky-400">{min.temp.toFixed(1)}°C</p>
              <p className="mt-1 text-sm text-muted-foreground">{min.name}</p>
              {daily?.min && (
                <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                  {t("home.extremes.dailyMin")}
                  <span className="font-semibold text-foreground">
                    {daily.min.temp.toFixed(1)}°C
                  </span>
                  {t("home.extremes.at", { name: daily.min.name, time: hhmm(daily.min.time) })}
                </p>
              )}
            </div>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {max.source === "SHMÚ" ? t("home.source.shmu") : t("home.source.metar")}
          </p>
        </>
      )}
    </section>
  );
}
