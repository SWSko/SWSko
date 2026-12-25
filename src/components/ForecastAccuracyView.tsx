import type { ForecastAccuracy } from "@/lib/forecast-accuracy";
import { MEAN_MODEL } from "@/lib/forecast-eval";

const deg = (v: number | null) => (v == null ? "–" : `${v.toFixed(1).replace(".", ",")} °C`);
const pct = (v: number | null) => (v == null ? "–" : `${Math.round(v)} %`);
const skDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
  });

const CARD = "rounded-xl border border-border/60 bg-card/50 p-4";

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className={CARD}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}

export default function ForecastAccuracyView({ data }: { data: ForecastAccuracy }) {
  const { mean } = data;
  if (!mean) {
    return (
      <p className={`mt-6 text-sm text-muted-foreground ${CARD}`}>
        Za toto obdobie zatiaľ nemáme dosť porovnaní predpovede s meraním.
      </p>
    );
  }
  const worst = Math.max(...data.models.map((m) => m.tempMae ?? 0), 0.1);
  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Denné maximum"
          value={deg(mean.tmaxMae)}
          hint="o toľko sa v priemere líšilo od merania"
        />
        <Kpi
          label="Nočné minimum"
          value={deg(mean.tminMae)}
          hint="o toľko sa v priemere líšilo od merania"
        />
        <Kpi label="Prší / neprší" value={pct(mean.rainHit)} hint="trafených prípadov" />
        <Kpi
          label="Teplota do 2 °C"
          value={pct(mean.within?.[1] ?? null)}
          hint={
            mean.within ? `do 1 °C ${mean.within[0]} %, do 3 °C ${mean.within[2]} %` : "bez údajov"
          }
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className={CARD}>
          <h2 className="text-sm font-semibold">Deň po dni</h2>
          <table className="mt-3 w-full text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="pb-2 font-normal">Deň</th>
                <th className="pb-2 text-right font-normal">Maximum</th>
                <th className="pb-2 text-right font-normal">Minimum</th>
                <th className="pb-2 text-right font-normal">Dážď</th>
              </tr>
            </thead>
            <tbody>
              {data.byDay.map((d) => (
                <tr key={d.date} className="border-t border-border/50">
                  <td className="py-1.5">{skDay(d.date)}</td>
                  <td className="py-1.5 text-right">± {deg(d.tmaxMae)}</td>
                  <td className="py-1.5 text-right">± {deg(d.tminMae)}</td>
                  <td className="py-1.5 text-right">{pct(d.rainHit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className={CARD}>
          <h2 className="text-sm font-semibold">Porovnanie modelov</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Priemerná chyba teploty – kratší pruh je lepší.
          </p>
          <ul className="mt-3 space-y-2.5">
            {data.models.map((m) => (
              <li key={m.id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className={`truncate ${m.id === MEAN_MODEL ? "font-semibold" : ""}`}>
                    {m.label}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {deg(m.tempMae)}
                    <span className="ml-2 text-xs text-muted-foreground">
                      dážď {pct(m.rainHit)}
                    </span>
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted/40">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${((m.tempMae ?? 0) / worst) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        Ako to počítame: každý večer uložíme predpovede modelov na nasledujúci deň a po polnoci ich
        porovnáme s tým, čo namerali stanice SHMÚ ({data.stations} staníc, vyhodnotené dni:{" "}
        {data.evaluatedDays}). Hodnoty hore a tabuľka po dňoch patria „Priemeru SWS“ – priemeru
        všetkých sledovaných modelov. Nehodnotíme nimi predpovede, ktoré píše náš tím.
      </p>
    </>
  );
}
