import { useCallback, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Crosshair, Loader2, MapPin, RefreshCw, Thermometer, Wind } from "lucide-react";
import { getHereNow, type HereNow as HereNowData } from "@/lib/here-now.functions";
import { toKmh } from "@/lib/wind-constants";
import { styleForJav } from "@/lib/jav-style";

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: HereNowData };

function timeSk(iso: string): string {
  return new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });
}

/** „Tu a teraz“ — situácia okolo používateľa podľa GPS (poloha sa neukladá). */
export default function HereNow() {
  const fetchHereNow = useServerFn(getHereNow);
  const [state, setState] = useState<State>({ kind: "idle" });

  const run = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setState({ kind: "error", message: "Tvoj prehliadač nepodporuje zisťovanie polohy." });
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
            message:
              "Údaje sa nepodarilo načítať. Ak si mimo Slovenska, prehľad zatiaľ nedokážeme zostaviť.",
          });
        }
      },
      () =>
        setState({
          kind: "error",
          message:
            "Polohu sa nepodarilo zistiť. Povoľ prístup k polohe v prehliadači a skús to znova.",
        }),
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 5 * 60_000 },
    );
  }, [fetchHereNow]);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6">
      <div className="rounded-xl border border-border bg-card/60 p-4 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Tu a teraz
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Podľa tvojej polohy ukážeme teplotu, vietor a čo sa deje v okolí. Polohu nikam
              neukladáme.
            </p>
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
            {state.kind === "ready" ? "Obnoviť" : "Tu a teraz"}
          </button>
        </div>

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
  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center gap-2 text-sm">
        <MapPin className="h-4 w-4 text-primary" />
        <span className="font-medium">
          {data.place ? data.place.name : "Neznáme miesto"}
          {data.okres ? ` (okres ${data.okres})` : ""}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-background/60 p-3">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Thermometer className="h-4 w-4 text-primary" /> Teplota
          </div>
          {data.temp ? (
            <p className="mt-1 text-sm">
              <span className="text-2xl font-bold">{data.temp.value.toFixed(1)} °C</span>
              <span className="ml-2 text-muted-foreground">
                {data.temp.station} · {data.temp.km} km · {timeSk(data.temp.obsTime)}
              </span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Merania nie sú dostupné.</p>
          )}
        </div>

        <div className="rounded-lg border border-border bg-background/60 p-3">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
            <Wind className="h-4 w-4 text-primary" /> Vietor — dve najbližšie stanice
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
                    {s.gust != null ? ` (nárazy ${toKmh(s.gust)} km/h)` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Merania nie sú dostupné.</p>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-background/60 p-3">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">
          Zrážky a búrky okolo teba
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
            {data.radarOutage
              ? "Radarové dáta sú momentálne nedostupné."
              : "V okolí nevidíme žiadne zrážky ani búrky."}
          </p>
        )}
      </div>

      <div className="rounded-lg border border-border bg-background/60 p-3">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">
          Hlásenia v okolí 100 km
        </div>
        {data.reports.length ? (
          <ul className="mt-2 space-y-1 text-sm">
            {data.reports.map((r, i) => {
              const st = styleForJav(r.typ);
              return (
                <li key={`${r.typ}-${r.createdAt}-${i}`} className="flex flex-wrap items-baseline gap-x-2">
                  <span
                    className="rounded px-1.5 py-0.5 text-xs font-semibold"
                    style={{ backgroundColor: `${st.color}33`, color: st.color }}
                  >
                    {st.emoji} {r.typ}
                  </span>
                  <span>
                    {r.km <= 3 ? "priamo tu" : `${r.km} km ${r.dir}`}
                    {r.lokalita ? ` · ${r.lokalita}` : r.okres ? ` · okres ${r.okres}` : ""}
                  </span>
                  <span className="text-xs text-muted-foreground">{timeSk(r.createdAt)}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            V okruhu 100 km nemáme žiadne aktívne hlásenia.
          </p>
        )}
      </div>
    </div>
  );
}
