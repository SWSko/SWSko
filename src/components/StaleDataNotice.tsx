import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { getSkObservations } from "@/lib/observations.functions";

/** Po koľkých minútach bez nových meraní zobrazíme upozornenie. */
const STALE_MINUTES = 60;

/**
 * Upozornenie, že merania zo SHMÚ momentálne nepribúdajú (výpadok zdroja).
 * Zmizne automaticky, hneď ako dáta začnú znova tiecť.
 */
export default function StaleDataNotice() {
  const fetchObs = useServerFn(getSkObservations);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { data, isLoading } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    refetchInterval: 10 * 60_000,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  if (!mounted || isLoading) return null;

  const readings = data ?? [];
  const newest = readings.reduce((acc, r) => Math.max(acc, new Date(r.obsTime).getTime()), 0);
  const ageMin = newest ? Math.round((Date.now() - newest) / 60_000) : null;

  if (readings.length > 0 && ageMin !== null && ageMin < STALE_MINUTES) return null;

  const hours = ageMin !== null ? Math.floor(ageMin / 60) : 0;
  const agoText =
    ageMin === null ? null : hours > 0 ? `${hours} h ${ageMin % 60} min` : `${ageMin} min`;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6">
      <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div className="text-sm">
          <p className="font-semibold text-amber-200">Merania nie sú aktuálne</p>
          <p className="mt-1 text-muted-foreground">
            {readings.length === 0
              ? "Zo SHMÚ sa momentálne nedarí načítať žiadne merania. Zobrazené hodnoty môžu chýbať alebo byť neúplné."
              : `SHMÚ práve nezverejňuje nové merania — posledné údaje sú spred ${agoText}. Zobrazené teploty preto nemusia zodpovedať skutočnosti.`}{" "}
            Upozornenie zmizne samo, len čo dáta začnú znova pribúdať.
          </p>
        </div>
      </div>
    </section>
  );
}
