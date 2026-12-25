import { useState, type ReactNode } from "react";
import {
  CheckCheckIcon,
  CheckIcon,
  CloudRainIcon,
  MinusIcon,
  ThermometerIcon,
  XIcon,
} from "lucide-react";
import { outOfTen, rateDay, type DayRating, type ForecastAccuracy } from "@/lib/forecast-accuracy";
import { MEAN_MODEL } from "@/lib/forecast-eval";

const deg = (v: number | null) => (v == null ? "–" : `${v.toFixed(1).replace(".", ",")} °C`);
const skDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", {
    weekday: "long",
    day: "numeric",
    month: "numeric",
  });

const CARD = "rounded-xl border border-border/60 bg-card/50 p-4 sm:p-5";
/** Toľko dní vidno hneď, zvyšok po kliknutí. */
const SHORT_LIST = 7;

const RATING: Record<DayRating, { label: string; icon: typeof CheckIcon; tone: string }> = {
  great: { label: "Vyšla výborne", icon: CheckCheckIcon, tone: "bg-emerald-500/15 text-success" },
  good: { label: "Vyšla dobre", icon: CheckIcon, tone: "bg-primary/15 text-primary" },
  partly: { label: "Vyšla čiastočne", icon: MinusIcon, tone: "bg-amber-500/15 text-warning" },
  missed: { label: "Nevyšla", icon: XIcon, tone: "bg-destructive/15 text-destructive" },
};

/** „8 z 10“ s desiatimi bodkami a vysvetlením bežnou rečou. */
function Score({
  icon,
  title,
  percent,
  children,
}: {
  icon: ReactNode;
  title: string;
  percent: number;
  children: ReactNode;
}) {
  const hits = outOfTen(percent);
  return (
    <section className={CARD}>
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        {icon}
        {title}
      </h2>
      <p className="mt-3 text-4xl font-bold tabular-nums">
        {hits} <span className="text-xl font-semibold text-muted-foreground">z 10</span>
      </p>
      <div className="mt-3 flex gap-1.5" aria-hidden>
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className={`h-3 w-3 rounded-full ${i < hits ? "bg-primary" : "bg-muted-foreground/25"}`}
          />
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{children}</p>
    </section>
  );
}

export default function ForecastAccuracyView({ data }: { data: ForecastAccuracy }) {
  const [all, setAll] = useState(false);
  const { mean } = data;
  if (!mean) {
    return (
      <p className={`mt-6 text-sm text-muted-foreground ${CARD}`}>
        Za toto obdobie zatiaľ nemáme dosť porovnaní predpovede so skutočnosťou.
      </p>
    );
  }
  const usual = rateDay(mean).temp;
  const days = all ? data.byDay : data.byDay.slice(0, SHORT_LIST);
  return (
    <>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {mean.within && (
          <Score
            icon={<ThermometerIcon className="h-4 w-4 text-primary" aria-hidden />}
            title="Teplota"
            percent={mean.within[1]}
          >
            Toľkokrát sa predpoveď líšila od skutočnosti najviac o 2 °C. Bežne bola vedľa o{" "}
            {deg(usual)}.
          </Score>
        )}
        {mean.rainHit != null && (
          <Score
            icon={<CloudRainIcon className="h-4 w-4 text-primary" aria-hidden />}
            title="Bude pršať?"
            percent={mean.rainHit}
          >
            Toľkokrát predpoveď správne povedala, či bude pršať alebo snežiť, alebo ostane sucho.
          </Score>
        )}
      </div>

      <section className={`mt-4 ${CARD}`}>
        <h2 className="text-sm font-semibold">Ako vyšla deň po dni</h2>
        <ul className="mt-2 divide-y divide-border/50">
          {days.map((d) => {
            const { temp, rating } = rateDay(d);
            const r = rating && RATING[rating];
            return (
              <li
                key={d.date}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium first-letter:uppercase">{skDay(d.date)}</div>
                  <div className="text-xs text-muted-foreground">
                    {temp != null && `teplota vedľa o ${deg(temp)}`}
                    {temp != null && d.rainHit != null && " · "}
                    {d.rainHit != null && `zrážky sedeli na ${Math.round(d.rainHit)} % miest`}
                  </div>
                </div>
                {r && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${r.tone}`}
                  >
                    <r.icon className="h-3.5 w-3.5" aria-hidden />
                    {r.label}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {data.byDay.length > SHORT_LIST && (
          <button
            type="button"
            onClick={() => setAll((v) => !v)}
            className="mt-1 min-h-10 text-sm font-medium text-primary hover:underline"
          >
            {all ? "Zobraziť menej" : `Zobraziť všetky dni (${data.byDay.length})`}
          </button>
        )}
      </section>

      <details className={`mt-4 ${CARD}`}>
        <summary className="cursor-pointer text-sm font-semibold">
          Pre zvedavých: ktorý model bol najpresnejší
        </summary>
        <p className="mt-2 text-xs text-muted-foreground">
          Model je počítačový výpočet počasia. Číslo hovorí, o koľko bola jeho teplota v priemere
          vedľa – čím menej, tým lepšie.
        </p>
        <ol className="mt-3 divide-y divide-border/50">
          {data.models.map((m, i) => (
            <li
              key={m.id}
              className={`flex justify-between gap-3 py-2 text-sm ${m.id === MEAN_MODEL ? "font-semibold" : ""}`}
            >
              <span className="min-w-0">
                <span className="mr-2 inline-block w-5 text-right tabular-nums text-muted-foreground">
                  {i + 1}.
                </span>
                {m.id === MEAN_MODEL ? "Priemer všetkých modelov" : m.label}
              </span>
              <span className="shrink-0 tabular-nums">{deg(m.tempMae)}</span>
            </li>
          ))}
        </ol>
      </details>

      <p className="mt-4 text-xs text-muted-foreground">
        Hodnotíme priemer počítačových modelov, nie predpovede, ktoré píše náš tím. Porovnávame ho s{" "}
        {data.stations} stanicami SHMÚ, doteraz za {data.evaluatedDays}{" "}
        {data.evaluatedDays === 1 ? "deň" : data.evaluatedDays < 5 ? "dni" : "dní"}.
      </p>
    </>
  );
}
