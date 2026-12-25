import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { styleForJav } from "@/lib/jav-style";
import { dayReasons, type Extreme, type WeatherDay } from "@/lib/weather-days";
import type { WeatherDayDetail } from "@/lib/weather-days.functions";

const nf = new Intl.NumberFormat("sk-SK", { maximumFractionDigits: 1 });
const CARD = "rounded-xl border border-border/60 bg-card/50 p-4";
const date = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", options);
export const longDay = (iso: string) =>
  date(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** Významné dni po mesiacoch, od najnovšieho. */
export function ArchiveList({ days }: { days: WeatherDay[] }) {
  if (!days.length) {
    return (
      <p className={`mt-6 text-sm text-muted-foreground ${CARD}`}>
        V archíve zatiaľ nič nie je. Deň sem pribudne, keď prinesie búrky, silný vietor, výdatné
        zrážky, horúčavu, silný mráz alebo veľa hlásení od ľudí.
      </p>
    );
  }
  const months = new Map<string, WeatherDay[]>();
  for (const d of days) {
    const key = d.day.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), d]);
  }
  return (
    <div className="mt-6 space-y-6">
      {[...months].map(([month, list]) => (
        <section key={month}>
          <h2 className="mb-2 text-sm font-semibold first-letter:uppercase">
            {date(`${month}-01`, { month: "long", year: "numeric" })}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {list.map((d) => (
              <li key={d.day}>
                <Link
                  to="/archiv/$den"
                  params={{ den: d.day }}
                  className={`flex h-full gap-4 transition-colors hover:border-primary/40 ${CARD}`}
                >
                  <span className="w-12 shrink-0 text-center">
                    <span className="block text-2xl font-bold leading-none tabular-nums">
                      {Number(d.day.slice(8))}.
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {date(d.day, { weekday: "short" })}
                    </span>
                  </span>
                  <span className="min-w-0 space-y-1">
                    {dayReasons(d).map((r) => (
                      <span key={r.id} className="block text-sm">
                        <span aria-hidden>{r.emoji} </span>
                        <span className="font-medium">{r.label}</span>
                        <span className="text-muted-foreground"> · {r.text}</span>
                      </span>
                    ))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Fact({ label, value, unit }: { label: string; value: Extreme | null; unit: string }) {
  return (
    <div className={CARD}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">
        {value ? `${nf.format(value.value)} ${unit}` : "–"}
      </div>
      <div className="mt-1 truncate text-xs text-muted-foreground">
        {value?.station ?? "bez merania"}
      </div>
    </div>
  );
}

/** Podrobnosti jedného dňa. */
export function ArchiveDay({ data }: { data: WeatherDayDetail }) {
  const { day } = data;
  const reasons = day ? dayReasons(day) : [];
  const most = day?.okresy[0]?.strikes ?? 1;
  return (
    <>
      {!day ? (
        <p className={`mt-6 text-sm text-muted-foreground ${CARD}`}>
          Za tento deň nemáme uložený súhrn.
        </p>
      ) : (
        <>
          {reasons.length > 0 ? (
            <ul className="mt-6 space-y-2">
              {reasons.map((r) => (
                <li key={r.id} className={`flex items-baseline gap-3 ${CARD}`}>
                  <span aria-hidden>{r.emoji}</span>
                  <span className="min-w-0 text-sm">
                    <span className="font-semibold">{r.label}</span>
                    <span className="text-muted-foreground"> · {r.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`mt-6 text-sm text-muted-foreground ${CARD}`}>
              Bežný deň bez výrazného počasia.
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Fact label="Najvyššia teplota" value={day.tmax} unit="°C" />
            <Fact label="Najnižšia teplota" value={day.tmin} unit="°C" />
            <Fact label="Najviac zrážok" value={day.precip} unit="mm" />
            <Fact label="Najsilnejší náraz vetra" value={day.gust} unit="km/h" />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className={CARD}>
              <h2 className="text-sm font-semibold">Blesky: {nf.format(day.strikes)}</h2>
              {day.okresy.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  V ten deň sme nad Slovenskom nezaznamenali žiadny výboj.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {day.okresy.map((o) => (
                    <li key={o.okres}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="truncate">{o.okres}</span>
                        <span className="tabular-nums">{nf.format(o.strikes)}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted/40">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${(o.strikes / most) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className={CARD}>
              <h2 className="text-sm font-semibold">Hlásenia od ľudí</h2>
              {!day.reports?.length ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {day.reports ? "V ten deň nikto nič nehlásil." : "Za tento deň ich už nemáme."}
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5 text-sm">
                  {day.reports.map((r) => (
                    <li key={r.typ} className="flex justify-between gap-3">
                      <span className="truncate">
                        <span aria-hidden>{styleForJav(r.typ).emoji} </span>
                        {r.typ}
                      </span>
                      <span className="tabular-nums">{nf.format(r.count)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      {data.forecasts.length > 0 && (
        <section className={`mt-4 ${CARD}`}>
          <h2 className="text-sm font-semibold">Predpovede SWS z tohto dňa</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {data.forecasts.map((f) => (
              <li key={f.id}>
                <Link
                  to="/predpovede/$id"
                  params={{ id: f.id }}
                  className="inline-block py-1 text-primary hover:underline"
                >
                  {f.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav aria-label="Ďalšie významné dni" className="mt-6 flex justify-between gap-3 text-sm">
        {data.previous ? (
          <Link
            to="/archiv/$den"
            params={{ den: data.previous }}
            className="inline-flex min-h-10 items-center gap-1.5 text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {date(data.previous, { day: "numeric", month: "numeric", year: "numeric" })}
          </Link>
        ) : (
          <span />
        )}
        {data.next && (
          <Link
            to="/archiv/$den"
            params={{ den: data.next }}
            className="inline-flex min-h-10 items-center gap-1.5 text-primary hover:underline"
          >
            {date(data.next, { day: "numeric", month: "numeric", year: "numeric" })}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
      </nav>
    </>
  );
}
