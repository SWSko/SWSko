import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Crosshair, Loader2 } from "lucide-react";
import { getHereNow, type HereNow } from "@/lib/here-now.functions";
import { toKmh } from "@/lib/wind-constants";
import { fmt1 } from "@/lib/format-num";
import { cn } from "@/lib/utils";

const CITIES = [
  { name: "Bratislava", lat: 48.1486, lon: 17.1077 },
  { name: "Nitra", lat: 48.3069, lon: 18.0864 },
  { name: "Trenčín", lat: 48.8945, lon: 18.0444 },
  { name: "Žilina", lat: 49.2231, lon: 18.7394 },
  { name: "Banská Bystrica", lat: 48.7363, lon: 19.1462 },
  { name: "Poprad", lat: 49.0598, lon: 20.2975 },
  { name: "Prešov", lat: 48.9984, lon: 21.2339 },
  { name: "Košice", lat: 48.7164, lon: 21.2611 },
];
const CITY_KEY = "sws-kids-city";

type Advice = { emoji: string; title: string; tips: string[] };

/** Detské vysvetlenie aktuálneho počasia a čo si obliecť. */
export function kidsAdvice(d: HereNow): Advice {
  const temp = d.temp?.value ?? null;
  const st = d.stations.find((s) => s.gust != null || s.wind != null);
  const gust = st?.gust != null ? toKmh(st.gust) : st?.wind != null ? toKmh(st.wind) : 0;
  const storm = d.hints.some((h) => h.kind === "storm");
  const rain = d.hints.some((h) => h.kind === "rain");
  const tips: string[] = [];
  let emoji = "🌤️";
  let title = "Pekný deň";

  if (temp != null) {
    if (temp < 0) {
      emoji = "🥶";
      title = "Mrzne";
      tips.push("Obleč si teplú bundu, čiapku, šál a rukavice.", "Pozor na šmykľavý chodník!");
    } else if (temp < 10) {
      emoji = "🧥";
      title = "Je chladno";
      tips.push("Zober si bundu a čiapku.");
    } else if (temp < 18) {
      emoji = "🧶";
      title = "Je príjemne chladno";
      tips.push("Hodí sa mikina alebo ľahká bunda.");
    } else if (temp < 28) {
      emoji = "😎";
      title = "Je teplo";
      tips.push("Stačí tričko, ale na večer si vezmi mikinu.");
    } else {
      emoji = "🥵";
      title = "Je horúco";
      tips.push("Pi veľa vody, nos šiltovku a hraj sa v tieni.", "Natri sa krémom na opaľovanie.");
    }
  }
  if (gust >= 50) {
    emoji = "🌬️";
    title = "Fúka silný vietor";
    tips.push("Drž sa ďalej od stromov a lešení – môžu padať konáre.");
  }
  if (rain) {
    if (!storm) emoji = "🌧️";
    tips.push("Neďaleko prší – zober si dáždnik alebo pršiplášť.");
  }
  if (storm) {
    emoji = "⛈️";
    title = "Blízko je búrka";
    tips.unshift("Zostaň radšej dnu. Ak počuješ hrom, hneď choď do budovy!");
  }
  return { emoji, title, tips };
}

type State =
  | { kind: "idle" }
  | { kind: "loading"; label: string }
  | { kind: "ready"; label: string; data: HereNow }
  | { kind: "error"; message: string };

/** Karta „Aké je počasie teraz?“ pre deti – podľa mesta alebo polohy. */
export default function KidsWeatherNow() {
  const fetchHereNow = useServerFn(getHereNow);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function load(lat: number, lon: number, label: string) {
    setState({ kind: "loading", label });
    try {
      const data = await fetchHereNow({
        data: { lat: Number(lat.toFixed(4)), lon: Number(lon.toFixed(4)) },
      });
      setState({ kind: "ready", label, data });
    } catch {
      setState({ kind: "error", message: "Počasie sa nepodarilo načítať. Skús to o chvíľu." });
    }
  }

  function pickCity(c: (typeof CITIES)[number]) {
    try {
      localStorage.setItem(CITY_KEY, c.name);
    } catch {
      /* súkromný režim */
    }
    void load(c.lat, c.lon, c.name);
  }

  function nearMe() {
    if (!navigator.geolocation) {
      setState({ kind: "error", message: "Tento prehliadač nevie zistiť polohu. Vyber si mesto." });
      return;
    }
    setState({ kind: "loading", label: "pri tebe" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (latitude < 46.5 || latitude > 50.5) {
          setState({ kind: "error", message: "Si mimo Slovenska. Vyber si mesto." });
          return;
        }
        void load(latitude, longitude, "pri tebe");
      },
      () => setState({ kind: "error", message: "Polohu sa nepodarilo zistiť. Vyber si mesto." }),
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 5 * 60_000 },
    );
  }

  // naposledy zvolené mesto
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(CITY_KEY);
    } catch {
      /* súkromný režim */
    }
    const c = CITIES.find((x) => x.name === saved);
    if (c) void load(c.lat, c.lon, c.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const active = state.kind === "loading" || state.kind === "ready" ? state.label : null;
  const advice = state.kind === "ready" ? kidsAdvice(state.data) : null;

  return (
    <section className="rounded-3xl border-2 border-primary/20 bg-card p-5 shadow-sm sm:p-6">
      <h2 className="text-2xl font-bold text-foreground">Aké je počasie teraz?</h2>
      <p className="mt-1 text-sm text-muted-foreground">Vyber, kde si – poradíme, čo si obliecť.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {CITIES.map((c) => (
          <button
            key={c.name}
            type="button"
            onClick={() => pickCity(c)}
            aria-pressed={active === c.name}
            className={cn(
              "rounded-full border-2 px-3 py-1.5 text-sm font-semibold transition",
              active === c.name
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:border-primary",
            )}
          >
            {c.name}
          </button>
        ))}
        <button
          type="button"
          onClick={nearMe}
          aria-pressed={active === "pri tebe"}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-sm font-semibold transition",
            active === "pri tebe"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-dashed border-primary/50 bg-background text-primary hover:border-primary",
          )}
        >
          <Crosshair className="h-4 w-4" /> Pri mne
        </button>
      </div>

      {state.kind === "loading" ? (
        <div className="mt-5 flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> Pozerám sa na oblohu…
        </div>
      ) : null}
      {state.kind === "error" ? (
        <p className="mt-4 text-sm text-destructive">{state.message}</p>
      ) : null}
      {state.kind === "ready" && advice ? (
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="text-6xl" aria-hidden>
              {advice.emoji}
            </span>
            <div>
              <p className="kids-font text-4xl font-extrabold text-foreground">
                {state.data.temp ? `${fmt1(state.data.temp.value)} °C` : "–"}
              </p>
              <p className="text-base font-semibold text-foreground">{advice.title}</p>
              <p className="text-xs text-muted-foreground">
                {state.data.place?.name ?? state.label}
                {state.data.temp ? ` · stanica ${state.data.temp.station}` : ""}
              </p>
            </div>
          </div>
          <ul className="grid flex-1 gap-2">
            {advice.tips.map((tip) => (
              <li key={tip} className="rounded-xl bg-muted/70 px-3 py-2 text-base text-foreground">
                👉 {tip}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
