import { ClientOnly, Link } from "@tanstack/react-router";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { lazyRetry } from "@/lib/lazy-retry";
import { styleForJav } from "@/lib/jav-style";
import { addMonths, dayReasons, monthCells, type Extreme, type MonthDay } from "@/lib/weather-days";
import type { WeatherDayDetail, WeatherMonth } from "@/lib/weather-days.functions";

const ArchiveDayMap = lazyRetry(() => import("@/components/ArchiveDayMap"));

const nf = new Intl.NumberFormat("sk-SK", { maximumFractionDigits: 1 });
const CARD = "rounded-xl border border-border/60 bg-card/50 p-4";
const date = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", options);

const WEEKDAYS = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];

function MonthLink({ month, label, off }: { month: string; label: string; off: boolean }) {
  const Icon = label === "Predchádzajúci mesiac" ? ChevronLeft : ChevronRight;
  const box = "flex h-10 w-10 items-center justify-center rounded-lg border border-border/60";
  if (off) {
    return (
      <span className={`${box} opacity-30`} aria-hidden>
        <Icon className="h-5 w-5" />
      </span>
    );
  }
  return (
    <Link
      to="/archiv"
      search={{ mesiac: month }}
      resetScroll={false}
      aria-label={label}
      className={`${box} bg-card/50 transition-colors hover:border-primary/40`}
    >
      <Icon className="h-5 w-5" />
    </Link>
  );
}

/** Kalendár mesiaca: výrazné dni sú zvýraznené, otvoriť sa dá každý uložený deň. */
export function ArchiveCalendar({ data }: { data: WeatherMonth }) {
  const { month, first, last } = data;
  if (!first || !last) {
    return (
      <p className={`mt-6 text-sm text-muted-foreground ${CARD}`}>V archíve zatiaľ nič nie je.</p>
    );
  }
  const days = new Map(data.days.map((d) => [d.day, d]));
  const significant = data.days.filter((d) => d.reasons.length > 0).reverse();
  return (
    <>
      <section className={`mt-6 ${CARD}`}>
        <div className="flex items-center justify-between gap-3">
          <MonthLink
            month={addMonths(month, -1)}
            label="Predchádzajúci mesiac"
            off={month <= first.slice(0, 7)}
          />
          <h2 className="text-base font-semibold first-letter:uppercase">
            {date(`${month}-01`, { month: "long", year: "numeric" })}
          </h2>
          <MonthLink
            month={addMonths(month, 1)}
            label="Ďalší mesiac"
            off={month >= last.slice(0, 7)}
          />
        </div>
        <div
          aria-hidden
          className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground sm:gap-1.5"
        >
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-1.5">
          {monthCells(month).map((day, i) =>
            day ? <DayCell key={day} day={day} info={days.get(day)} /> : <span key={i} />,
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Zvýraznené sú dni s výrazným počasím. Ťukni na deň a uvidíš mapu teplôt a namerané
          hodnoty.
        </p>
      </section>
      <h2 className="mt-6 text-sm font-semibold">Výrazné dni v tomto mesiaci</h2>
      {significant.length === 0 ? (
        <p className={`mt-2 text-sm text-muted-foreground ${CARD}`}>
          V tomto mesiaci zatiaľ žiadny deň neprekročil naše hranice.
        </p>
      ) : (
        <ArchiveList days={significant} />
      )}
    </>
  );
}

function DayCell({ day, info }: { day: string; info?: MonthDay }) {
  const box =
    "flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border text-sm tabular-nums sm:h-16";
  const number = Number(day.slice(8));
  if (!info) {
    return (
      <span className={`${box} border-transparent text-muted-foreground opacity-40`}>{number}</span>
    );
  }
  const { reasons } = info;
  const label = `${date(day, { day: "numeric", month: "long" })}${
    reasons.length ? `: ${reasons.map((r) => r.label).join(", ")}` : ""
  }`;
  return (
    <Link
      to="/archiv/$den"
      params={{ den: day }}
      aria-label={label}
      title={label}
      className={`${box} transition-colors hover:border-primary ${
        reasons.length
          ? "border-primary/60 bg-primary/15 font-bold"
          : "border-border/50 text-muted-foreground"
      }`}
    >
      <span>{number}</span>
      {reasons.length > 0 && (
        <span aria-hidden className="text-sm leading-none">
          {[...new Set(reasons.map((r) => r.emoji))].slice(0, 2).join("")}
        </span>
      )}
    </Link>
  );
}

function ArchiveList({ days }: { days: MonthDay[] }) {
  return (
    <ul className="mt-2 grid gap-2 sm:grid-cols-2">
      {days.map((d) => (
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
              {d.reasons.map((r) => (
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

          <ClientOnly fallback={null}>
            <Suspense fallback={<div className={`mt-4 h-72 animate-pulse ${CARD}`} />}>
              <ArchiveDayMap key={day.day} day={day.day} />
            </Suspense>
          </ClientOnly>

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
