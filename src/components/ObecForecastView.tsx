import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Cloud,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Info,
  Loader2,
  Moon,
  Sun,
  Wind,
  type LucideIcon,
} from "lucide-react";
import DistrictPicker from "@/components/DistrictPicker";
import ForecastTabs from "@/components/ForecastTabs";
import WeatherChart from "@/components/WeatherChart";
import { OWN_MODELS, type OwnModelId } from "@/lib/district-forecast.data";
import {
  currentHour,
  fetchObecForecast,
  obecDays,
  obecHours,
  obecText,
  type ObecDay,
  type ObecHour,
} from "@/lib/obec-forecast";
import { okresToSlug } from "@/lib/okres-slug";

const MODEL_KEY = "sws-obec-model";
const MODEL_TEXT: Record<OwnModelId, { name: string; hint: string }> = {
  "icon-eu": { name: "ICON-EU", hint: "5 dní dopredu" },
  aladin: { name: "ALADIN", hint: "3 dni, podrobnejší" },
};

const comma = (v: number, digits = 1) => v.toFixed(digits).replace(".", ",");

/** Celé stupne s typografickým mínusom; −0,4 je 0, nie „−0“. */
function degrees(v: number): string {
  const r = Math.round(v);
  return r < 0 ? `−${-r}°` : `${r}°`;
}

function dayName(date: string, today: string): string {
  const diff = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  if (diff === 0) return "Dnes";
  if (diff === 1) return "Zajtra";
  const wd = new Date(`${date}T12:00:00`).toLocaleDateString("sk-SK", { weekday: "long" });
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}`;
}

const shortDate = (date: string) => `${Number(date.slice(8, 10))}. ${Number(date.slice(5, 7))}.`;

function wetIcon(type: string): LucideIcon {
  return type === "sneh" || type === "dážď so snehom" ? CloudSnow : CloudRain;
}

function hourIcon(h: ObecHour): { Icon: LucideIcon; label: string } {
  if (h.type) return { Icon: wetIcon(h.type), label: h.type };
  const hour = Number(h.time.slice(11, 13));
  const night = hour < 6 || hour >= 20;
  const cloud = h.cloud ?? 50;
  if (cloud < 25) return { Icon: night ? Moon : Sun, label: "jasno" };
  if (cloud < 75) return { Icon: night ? CloudMoon : CloudSun, label: "polooblačno" };
  return { Icon: Cloud, label: "zamračené" };
}

/** Ikona dňa: zrážky majú prednosť, inak priemerná oblačnosť cez deň. */
function dayIcon(d: ObecDay, hours: ObecHour[]): { Icon: LucideIcon; label: string } {
  if (d.type && d.precip >= 0.5) return { Icon: wetIcon(d.type), label: d.type };
  const clouds = hours
    .filter((h) => h.time.startsWith(d.date) && h.time.slice(11) >= "07:00")
    .flatMap((h) => (h.cloud == null ? [] : [h.cloud]));
  const avg = clouds.length ? clouds.reduce((a, c) => a + c, 0) / clouds.length : 50;
  if (avg < 25) return { Icon: Sun, label: "jasno" };
  if (avg < 75) return { Icon: CloudSun, label: "polooblačno" };
  return { Icon: Cloud, label: "zamračené" };
}

function readModel(): OwnModelId {
  try {
    return localStorage.getItem(MODEL_KEY) === "aladin" ? "aladin" : "icon-eu";
  } catch {
    return "icon-eu";
  }
}

/** Predpoveď priamo pre obec z vlastných výpočtov ICON-EU a ALADIN. */
export default function ObecForecastView({
  okres,
  obec,
  onOkres,
  onObec,
}: {
  okres: string;
  obec: string;
  onOkres: (okres: string) => void;
  onObec: (obec: string, okres: string) => void;
}) {
  // null = ešte nevieme, čo si návštevník naposledy zvolil (vykreslenie na serveri)
  const [model, setModel] = useState<OwnModelId | null>(null);
  useEffect(() => setModel(readModel()), []);
  const chooseModel = (id: OwnModelId) => {
    setModel(id);
    try {
      localStorage.setItem(MODEL_KEY, id);
    } catch {
      /* súkromný režim */
    }
  };

  const { data, isPending, dataUpdatedAt } = useQuery({
    queryKey: ["obec-forecast", model, okres, obec],
    queryFn: () => fetchObecForecast(model!, okres, obec),
    enabled: !!model,
    staleTime: 10 * 60_000,
    refetchInterval: 30 * 60_000,
  });

  const view = useMemo(() => {
    if (!data) return null;
    const now = currentHour(new Date(dataUpdatedAt));
    const hours = obecHours(data, now);
    return { today: now.slice(0, 10), hours, days: obecDays(data, now), text: obecText(data, now) };
  }, [data, dataUpdatedAt]);

  /** vybraný deň; null = najbližších 24 hodín */
  const [day, setDay] = useState<string | null>(null);
  const selected = view?.days.some((d) => d.date === day) ? day : null;
  const shown = view
    ? selected
      ? view.hours.filter((h) => h.time.startsWith(selected))
      : view.hours.slice(0, 24)
    : [];
  const run = data
    ? new Date(data.run).toLocaleString("sk-SK", {
        day: "numeric",
        month: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bratislava",
      })
    : null;

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-10">
      <ForecastTabs active="place" />
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Počasie {obec}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Okres {okres} · automatická predpoveď priamo pre obec
        </p>
      </header>

      <DistrictPicker
        country="SK"
        okres={okres}
        obec={obec}
        onChange={onOkres}
        onObecChange={onObec}
      />

      <div
        role="group"
        aria-label="Model predpovede"
        className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/60 p-1 sm:w-96"
      >
        {OWN_MODELS.map(({ id }) => (
          <button
            key={id}
            type="button"
            aria-pressed={model === id}
            onClick={() => chooseModel(id)}
            className={`rounded-md px-2 py-1.5 text-sm font-semibold transition-colors ${
              model === id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {MODEL_TEXT[id].name}
            <span className="block text-[11px] font-normal text-muted-foreground">
              {MODEL_TEXT[id].hint}
            </span>
          </button>
        ))}
      </div>

      {isPending ? (
        <div className="flex h-80 items-center justify-center rounded-xl border border-border bg-card/60">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Načítavam" />
        </div>
      ) : !view?.hours.length ? (
        <p className="rounded-xl border border-border bg-card/60 p-6 text-sm text-muted-foreground">
          Predpoveď modelu sa nepodarilo načítať. Skús druhý model alebo predpoveď pre celý okres.
        </p>
      ) : (
        <>
          {!data?.at ? (
            <p className="flex items-start gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Výpočet pre túto obec zatiaľ nie je hotový. Ukazujeme hodnoty pre okres {okres}.
            </p>
          ) : null}

          {view.text.length ? (
            <section
              aria-label="Predpoveď textom"
              className="rounded-xl border border-border bg-card/60 p-4"
            >
              <h2 className="mb-3 text-lg font-semibold">Predpoveď textom</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {view.text.map((d) => (
                  <div key={d.date}>
                    <h3 className="text-sm font-semibold text-primary">
                      {d.label}{" "}
                      <span className="font-normal text-muted-foreground">{shortDate(d.date)}</span>
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-foreground/90">
                      {d.text.join(" ")}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section aria-label="Predpoveď po dňoch">
            <ul className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border bg-card/60">
              {view.days.map((d) => {
                const { Icon, label } = dayIcon(d, view.hours);
                const on = selected === d.date;
                return (
                  <li key={d.date}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setDay(on ? null : d.date)}
                      className={`grid w-full grid-cols-[5.5rem_1.75rem_5.5rem_1fr] items-center gap-2 px-3 py-2.5 text-left sm:grid-cols-[9rem_2rem_7rem_1fr] sm:px-4 ${
                        on ? "bg-primary/15" : "hover:bg-primary/5"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">
                          {dayName(d.date, view.today)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {d.from ? `od ${d.from}` : shortDate(d.date)}
                        </span>
                      </span>
                      <Icon className="h-6 w-6 text-primary" aria-label={label} />
                      <span className="whitespace-nowrap text-sm tabular-nums">
                        <b className="text-base">{degrees(d.tmax)}</b>
                        <span className="ml-1.5 text-muted-foreground">{degrees(d.tmin)}</span>
                      </span>
                      <span className="min-w-0 text-right text-xs text-muted-foreground">
                        <span className="block text-foreground">
                          {d.precip >= 0.1
                            ? `${comma(d.precip)} mm${d.type ? ` · ${d.type}` : ""}`
                            : "bez zrážok"}
                        </span>
                        {d.snow >= 0.5 && d.type !== "dážď" ? (
                          <span className="block">sneh asi {comma(d.snow, 0)} cm</span>
                        ) : null}
                        {d.freezingHours > 0 ? (
                          <span className="block font-semibold text-amber-700 dark:text-amber-400">
                            {d.type === "mrznúci dážď"
                              ? `trvanie ${d.freezingHours} h`
                              : `${d.freezingHours} h mrznúci dážď`}
                          </span>
                        ) : null}
                        {d.gust != null ? (
                          <span className="block">nárazy {Math.round(d.gust)} km/h</span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-label="Predpoveď po hodinách" className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {selected
                  ? `${dayName(selected, view.today)} hodinu po hodine`
                  : "Najbližších 24 hodín"}
              </h2>
              {selected ? (
                <button
                  type="button"
                  onClick={() => setDay(null)}
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  Najbližších 24 hodín
                </button>
              ) : null}
            </div>
            <div className="overflow-hidden rounded-xl border border-border bg-card/60">
              <ol
                key={`${model}|${selected}`}
                className="relative flex divide-x divide-border/50 overflow-x-auto"
              >
                {shown.map((h) => {
                  const { Icon, label } = hourIcon(h);
                  return (
                    <li
                      key={h.time}
                      className="flex w-[4.25rem] shrink-0 flex-col items-center gap-1 px-1 py-2.5 text-center"
                    >
                      <span className="text-xs font-medium text-muted-foreground">
                        {h.time.slice(11, 16)}
                      </span>
                      <Icon className="h-5 w-5 text-primary" aria-label={label} />
                      <span className="text-sm font-bold tabular-nums">
                        {h.temp == null ? "–" : degrees(h.temp)}
                      </span>
                      <span
                        className={`text-[11px] leading-tight ${
                          h.precip >= 0.1
                            ? "font-semibold text-sky-300"
                            : "text-muted-foreground/60"
                        }`}
                      >
                        {h.precip >= 0.1 ? `${comma(h.precip)} mm` : "–"}
                      </span>
                      <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                        <Wind className="h-3 w-3" aria-hidden />
                        {h.gust == null ? "–" : Math.round(h.gust)}
                        <span className="sr-only"> km/h</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              <p className="border-t border-border/50 px-3 py-1.5 text-[11px] text-muted-foreground">
                Teplota, zrážky za hodinu a nárazy vetra v km/h.
              </p>
            </div>
          </section>

          <section aria-label="Graf predpovede" className="min-w-0">
            <h2 className="mb-3 text-lg font-semibold">Vývoj počasia</h2>
            <WeatherChart hours={view.hours} />
          </section>

          <p className="text-xs text-muted-foreground">
            Výpočet {MODEL_TEXT[model!].name} z {run}. Automatická predpoveď bez úpravy
            meteorológom. Model má terén zjednodušený, preto sa teplota v kopcoch a dolinách môže
            líšiť o niekoľko stupňov.
            {model === "icon-eu" &&
              " Denné maximá ICON-EU skúšobne zvyšujeme o 1 až 2 °C podľa oblačnosti, lebo ich model podhodnocuje."}
          </p>
        </>
      )}

      <Link
        to="/pocasie/$okres"
        params={{ okres: okresToSlug(okres) }}
        className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
      >
        Okres {okres}: 7 dní a porovnanie modelov
        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
      </Link>
    </div>
  );
}
