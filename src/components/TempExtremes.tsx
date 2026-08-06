import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2 } from "lucide-react";
import { getSkObservations } from "@/lib/observations.functions";

export default function TempExtremes() {
  const fetchObs = useServerFn(getSkObservations);
  const { data, isLoading, dataUpdatedAt } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    refetchInterval: 10 * 60_000,
    staleTime: 5 * 60_000,
  });

  const readings = data ?? [];
  const sorted = [...readings].sort((a, b) => b.temp - a.temp);
  const max = sorted[0];
  const min = sorted[sorted.length - 1];
  const obsTime = max ? new Date(max.obsTime) : null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Namerané teploty na Slovensku
        </h2>
        {dataUpdatedAt > 0 && (
          <p className="text-xs text-muted-foreground">
            meranie{" "}
            {(obsTime ?? new Date(dataUpdatedAt)).toLocaleTimeString("sk-SK", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Načítavam údaje…
        </div>
      ) : !max || !min ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Údaje o teplote sa nepodarilo načítať.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <ArrowUp className="h-4 w-4 text-orange-400" />
                Najvyššia teplota
              </div>
              <p className="mt-3 text-4xl font-extrabold text-orange-400">
                {Math.round(max.temp)}°C
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{max.name}</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <ArrowDown className="h-4 w-4 text-sky-400" />
                Najnižšia teplota
              </div>
              <p className="mt-3 text-4xl font-extrabold text-sky-400">
                {Math.round(min.temp)}°C
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{min.name}</p>
            </div>
          </div>

          <ul className="mt-4 flex flex-wrap gap-2">
            {sorted.map((r) => (
              <li
                key={r.id}
                className="rounded-full border border-border bg-card/60 px-3 py-1 text-xs text-muted-foreground"
              >
                {r.name} <span className="font-semibold text-foreground">{Math.round(r.temp)}°C</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {max.source === "SHMÚ"
              ? "Zdroj: SHMÚ open data — automatické meteostanice, reálne namerané hodnoty."
              : "Zdroj: letiskové meteostanice (METAR) — záložný zdroj reálnych meraní."}
          </p>
        </>
      )}
    </section>
  );
}
