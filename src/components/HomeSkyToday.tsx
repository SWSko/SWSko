import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Sunrise, Sunset, Moon, ArrowRight, Sparkles } from "lucide-react";
import { MoonGlyph } from "@/components/MoonGlyph";
import { useSkyPlace } from "@/hooks/useSkyPlace";
import {
  formatDateTime,
  formatTime,
  getMoonQuarters,
  getSunMoon,
  getUpcomingShowers,
} from "@/lib/astro";
import { useT } from "@/i18n";

/** Kompaktný prehľad oblohy na úvodnej stránke. */
export default function HomeSkyToday() {
  const t = useT();
  const { place } = useSkyPlace();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 5 * 60_000);
    return () => clearInterval(t);
  }, []);

  const data = useMemo(() => {
    if (!now) return null;
    const sunMoon = getSunMoon(place, now);
    const quarter = getMoonQuarters(now, 1)[0]!;
    const shower = getUpcomingShowers(now, 1)[0];
    return { sunMoon, quarter, shower };
  }, [now, place]);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <div className="rounded-2xl border border-border/60 bg-card/60 p-4 backdrop-blur sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <Sparkles className="h-5 w-5 text-primary" />
            {t("home.sky.title")}
            <span className="text-xs font-normal text-muted-foreground">· {place.name}</span>
          </h2>
          <Link
            to="/obloha"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            {t("home.sky.showAll")}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {!data ? (
          <div className="h-24 animate-pulse rounded-xl bg-muted/30" />
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-border/50 bg-background/40 p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sunrise className="h-3.5 w-3.5" /> {t("home.sky.sunrise")}
              </p>
              <p className="mt-1 text-xl font-semibold">{formatTime(data.sunMoon.sunrise)}</p>
            </div>
            <div className="rounded-xl border border-border/50 bg-background/40 p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sunset className="h-3.5 w-3.5" /> {t("home.sky.sunset")}
              </p>
              <p className="mt-1 text-xl font-semibold">{formatTime(data.sunMoon.sunset)}</p>
            </div>
            <div className="col-span-2 flex items-center gap-3 rounded-xl border border-border/50 bg-background/40 p-3 sm:col-span-1">
              <MoonGlyph angle={data.sunMoon.moonPhaseAngle} />
              <div>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Moon className="h-3.5 w-3.5" /> {data.sunMoon.moonPhaseName}
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {t("home.sky.illumination", {
                    percent: (data.sunMoon.moonIllumination * 100).toFixed(0),
                  })}
                </p>
                <p className="text-xs text-muted-foreground">
                  {data.quarter.name}: {formatDateTime(data.quarter.time)}
                </p>
              </div>
            </div>
            <div className="col-span-2 rounded-xl border border-border/50 bg-background/40 p-3 sm:col-span-1">
              <p className="text-xs text-muted-foreground">{t("home.sky.nextMeteorShower")}</p>
              {data.shower ? (
                <>
                  <p className="mt-1 text-sm font-semibold">{data.shower.shower.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("home.sky.peak", {
                      time: formatDateTime(data.shower.peak),
                      condition: data.shower.condition,
                    })}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">—</p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
