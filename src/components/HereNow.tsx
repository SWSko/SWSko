import { dirLabel } from "@/lib/wind-dir";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Crosshair, Loader2, MapPin, RefreshCw, Thermometer, Wind } from "lucide-react";
import { getHereNow, type HereNow as HereNowData } from "@/lib/here-now.functions";
import { toKmh } from "@/lib/wind-constants";
import { styleForJav } from "@/lib/jav-style";
import { useT, useLanguage, HTML_LANG, type Lang } from "@/i18n";
import { javLabel } from "@/lib/jav-i18n";
import { fmtC } from "@/lib/format-num";

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: HereNowData };

function timeLocalized(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleTimeString(HTML_LANG[lang] || "sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

/** „Tu a teraz“ — situácia okolo používateľa podľa GPS (poloha sa neukladá). */
/** Karta „Počasie pri tebe“: podľa polohy (tlačidlo) a pre domovský okres (`extra`). */
export default function HereNow({
  extra,
  autoRun = false,
}: { extra?: ReactNode; autoRun?: boolean } = {}) {
  const t = useT();
  const fetchHereNow = useServerFn(getHereNow);
  const [state, setState] = useState<State>({ kind: "idle" });

  const run = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setState({ kind: "error", message: t("home.hereNow.noGeoSupport") });
      return;
    }
    setState({ kind: "loading" });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const data = await fetchHereNow({
            data: {
              lat: Number(pos.coords.latitude.toFixed(4)),
              lon: Number(pos.coords.longitude.toFixed(4)),
            },
          });
          setState({ kind: "ready", data });
        } catch {
          setState({
            kind: "error",
            message: t("home.hereNow.loadError"),
          });
        }
      },
      () =>
        setState({
          kind: "error",
          message: t("home.hereNow.geoError"),
        }),
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 5 * 60_000 },
    );
  }, [fetchHereNow, t]);

  // stránka „Tu a teraz“ (spodná lišta) – poloha sa zistí hneď po otvorení
  useEffect(() => {
    if (autoRun) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun]);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6">
      <div className="rounded-xl border border-border bg-card/60 p-4 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {t("home.nearYou.title")}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">{t("home.hereNow.desc")}</p>
          </div>
          <button
            type="button"
            onClick={run}
            disabled={state.kind === "loading"}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {state.kind === "loading" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : state.kind === "ready" ? (
              <RefreshCw className="h-4 w-4" />
            ) : (
              <Crosshair className="h-4 w-4" />
            )}
            {state.kind === "ready" ? t("home.hereNow.refresh") : t("home.hereNow.title")}
          </button>
        </div>

        {extra ? <div className="mt-3 empty:hidden">{extra}</div> : null}

        {state.kind === "error" && (
          <p className="mt-3 rounded-lg border border-border bg-background/60 px-3 py-2 text-sm text-muted-foreground">
            {state.message}
          </p>
        )}

        {state.kind === "ready" && <Result data={state.data} />}
      </div>
    </section>
  );
}

function Result({ data }: { data: HereNowData }) {
  const t = useT();
  const { lang } = useLanguage();
  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center gap-2 text-sm">
        <MapPin className="h-4 w-4 text-primary" />
        <span className="font-medium">
          {data.place ? data.place.name : t("home.hereNow.unknownPlace")}
          {data.okres ? t("home.hereNow.district", { okres: data.okres }) : ""}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-background/60 p-3">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Thermometer className="h-4 w-4 text-primary" /> {t("home.hereNow.temperature")}
          </div>
          {data.temp ? (
            <p className="mt-1 text-sm">
              <span className="text-2xl font-bold">{fmtC(data.temp.value)}</span>
              <span className="ml-2 text-muted-foreground">
                {data.temp.station} · {data.temp.km} km · {timeLocalized(data.temp.obsTime, lang)}
              </span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              {t("home.hereNow.measurementsUnavailable")}
            </p>
          )}
        </div>

        <div className="rounded-lg border border-border bg-background/60 p-3">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Wind className="h-4 w-4 text-primary" /> {t("home.hereNow.windNearestStation")}
          </div>
          {data.stations.length ? (
            <ul className="mt-1 space-y-1 text-sm">
              {data.stations.map((s) => (
                <li key={s.name} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {s.km} km {s.dir}
                  </span>
                  <span>
                    {s.wind != null ? `${toKmh(s.wind)} km/h` : "—"}
                    {s.windDir != null ? ` ${dirLabel(s.windDir)}` : ""}
                    {s.gust != null ? t("home.hereNow.gusts", { gust: toKmh(s.gust) }) : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              {t("home.hereNow.measurementsUnavailable")}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-background/60 p-3">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">
          {t("home.hereNow.precipStormsAround")}
        </div>
        {data.hints.length ? (
          <ul className="mt-1 space-y-1 text-sm">
            {data.hints.map((h) => (
              <li key={h.kind}>
                {h.kind === "storm" ? "⛈️ " : "🌧️ "}
                {h.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            {data.radarOutage ? t("home.hereNow.radarOutage") : t("home.hereNow.noPrecipStorms")}
          </p>
        )}
      </div>

      <div className="rounded-lg border border-border bg-background/60 p-3">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">
          {t("home.hereNow.reportsAround")}
        </div>
        {data.reports.length ? (
          <ul className="mt-2 space-y-1 text-sm">
            {data.reports.map((r, i) => {
              const st = styleForJav(r.typ);
              return (
                <li
                  key={`${r.typ}-${r.createdAt}-${i}`}
                  className="flex flex-wrap items-baseline gap-x-2"
                >
                  <span
                    className="rounded px-1.5 py-0.5 text-xs font-semibold"
                    style={{ backgroundColor: `${st.color}33`, color: st.color }}
                  >
                    {st.emoji} {javLabel(r.typ, t)}
                  </span>
                  <span>
                    {r.km <= 3 ? t("home.hereNow.rightHere") : `${r.km} km ${r.dir}`}
                    {r.lokalita
                      ? ` · ${r.lokalita}`
                      : r.okres
                        ? t("home.hereNow.districtLabel", { okres: r.okres })
                        : ""}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {timeLocalized(r.createdAt, lang)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">{t("home.hereNow.noReportsAround")}</p>
        )}
      </div>
    </div>
  );
}
