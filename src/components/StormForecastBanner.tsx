import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudLightning, Snowflake, X } from "lucide-react";
import {
  getStormForecast,
  type ForecastKind,
  type StormForecast,
} from "@/lib/storm-forecast.functions";
import { cutoutMapFromImage } from "@/lib/image-cutout";
import { useT, useLanguage, HTML_LANG } from "@/i18n";

function formatRange(from: string | null, to: string | null, lang: string, t: any): string | null {
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat(lang, {
      timeZone: "Europe/Bratislava",
      day: "numeric",
      month: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));

  if (from && to) return t("home.storm.validRange", { from: fmt(from), to: fmt(to) });
  if (from) return t("home.storm.validFrom", { from: fmt(from) });
  if (to) return t("home.storm.validTo", { to: fmt(to) });
  return null;
}

/** Farby stupňov predpovede snehu (ako na mape SWS). */
const SNOW_LEVELS = [
  ["#4fe3f7", "< 3 cm"],
  ["#1e90ff", "3 – 15 cm"],
  ["#0b2fc0", "15 – 30 cm"],
  ["#5a0b73", "30 – 50 cm"],
  ["#b12bd9", "> 50 cm"],
] as const;

/** Zobrazenie predpovede búrok alebo snehu v našom vizuáli (používa sa aj v náhľade v admine). */
export function StormForecastView({
  value,
  kind = "burky",
}: {
  value: StormForecast;
  kind?: ForecastKind;
}) {
  const snow = kind === "sneh";
  const Icon = snow ? Snowflake : CloudLightning;
  const t = useT();
  const { lang } = useLanguage();
  const [zoom, setZoom] = useState(false);
  const [cutout, setCutout] = useState<string | null>(null);
  const range = formatRange(value.valid_from, value.valid_to, HTML_LANG[lang] || "sk-SK", t);

  useEffect(() => {
    let active = true;
    setCutout(null);
    if (!value.image_url || value.cutout === false) return;
    cutoutMapFromImage(value.image_url).then((url) => {
      if (active) setCutout(url);
    });
    return () => {
      active = false;
    };
  }, [value.image_url, value.cutout]);

  const shown = cutout ?? value.image_url;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card/60 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-gradient-hero px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon className="h-5 w-5 text-primary" />
          <h2 className="text-sm font-bold uppercase tracking-wider">
            {t(snow ? "home.snow.title" : "home.storm.title")}
          </h2>
        </div>
        {range && <span className="text-xs font-medium text-muted-foreground">{range}</span>}
      </div>

      <button
        type="button"
        onClick={() => setZoom(true)}
        className="block w-full cursor-zoom-in bg-gradient-hero px-3 py-4"
        aria-label={t(snow ? "home.snow.zoomAlt" : "home.storm.zoomAlt")}
      >
        <img
          src={shown}
          alt={t(snow ? "home.snow.mapAlt" : "home.storm.mapAlt")}
          className="mx-auto h-auto w-full max-w-2xl drop-shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
          loading="lazy"
        />
      </button>

      <div className="space-y-3 px-4 py-4">
        {value.note && <p className="text-sm text-foreground">{value.note}</p>}
        {snow ? (
          <div className="border-t border-border/60 pt-4">
            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              {t("home.snow.legendTitle")}
            </h3>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium">
              {SNOW_LEVELS.map(([color, text]) => (
                <span key={text} className="flex items-center gap-2">
                  <i className="h-3 w-3 rounded-full" style={{ background: color }} />
                  {text}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 border-t border-border/60 pt-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                {t("home.storm.probabilityTitle")}
              </h3>
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium">
                <span className="flex items-center gap-2">
                  <i className="h-3 w-3 rounded-full bg-storm-low" />
                  {t("home.storm.probabilityLow")}
                </span>
                <span className="flex items-center gap-2">
                  <i className="h-3 w-3 rounded-full bg-storm-medium" />
                  {t("home.storm.probabilityMedium")}
                </span>
                <span className="flex items-center gap-2">
                  <i className="h-3 w-3 rounded-full bg-storm-high" />
                  {t("home.storm.probabilityHigh")}
                </span>
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                {t("home.storm.intensityTitle")}
              </h3>
              <div className="space-y-2 text-xs text-muted-foreground">
                <p>
                  <strong className="text-foreground">{t("home.storm.mild")}</strong>
                  {t("home.storm.mildDesc")}
                </p>
                <p>
                  <strong className="text-storm-strong">{t("home.storm.strong")}</strong>
                  {t("home.storm.strongDesc")}
                </p>
                <p>
                  <strong className="text-storm-intense">{t("home.storm.intense")}</strong>
                  {t("home.storm.intenseDesc")}
                </p>
              </div>
            </div>
          </div>
        )}
        <p className="border-t border-border/60 pt-3 text-xs text-muted-foreground">
          {t("home.storm.disclaimer")}
        </p>
      </div>

      {zoom && (
        <div
          className="fixed inset-0 z-[3000] flex items-center justify-center bg-background/95 p-4"
          onClick={() => setZoom(false)}
          role="presentation"
        >
          <button
            type="button"
            aria-label={t("home.storm.close")}
            onClick={() => setZoom(false)}
            className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
          <img
            src={shown}
            alt={t(snow ? "home.snow.mapAlt" : "home.storm.mapAlt")}
            className="max-h-full max-w-full rounded-lg"
          />
        </div>
      )}
    </div>
  );
}

/** Blok predpovede búrok alebo snehu na úvodnej stránke (zobrazí sa len ak ho admin zapne). */
export default function StormForecastBanner({ kind = "burky" }: { kind?: ForecastKind }) {
  const fetchForecast = useServerFn(getStormForecast);
  const { data } = useQuery({
    queryKey: [kind === "sneh" ? "snow-forecast" : "storm-forecast"],
    queryFn: () => fetchForecast({ data: { kind } }),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (!data) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <StormForecastView value={data} kind={kind} />
    </section>
  );
}
