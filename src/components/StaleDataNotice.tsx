import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { getSkObservations } from "@/lib/observations.functions";
import { shmuFreshness } from "@/lib/observation-freshness";
import { useT } from "@/i18n";

/**
 * Upozorní na staré merania; so `showAge` ukáže čas posledného merania aj pri čerstvých.
 * Vek meraní nemusí zodpovedať veku súboru: zdroj môže publikovať oneskorene.
 */
export default function StaleDataNotice({ showAge = false }: { showAge?: boolean }) {
  const t = useT();
  const fetchObs = useServerFn(getSkObservations);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { data, isLoading } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    refetchInterval: 2 * 60_000,
    staleTime: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  if (!mounted || isLoading) return null;

  const readings = data ?? [];
  const { newest, ageMinutes: ageMin, stale } = shmuFreshness(readings);

  if (!stale) {
    if (!showAge || newest === null) return null;
    const time = new Date(newest).toLocaleTimeString("sk-SK", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Bratislava",
    });
    return (
      <p className="mb-4 text-xs text-muted-foreground">
        {t("home.stale.age", { time, min: ageMin ?? 0 })}
      </p>
    );
  }

  const hours = ageMin !== null ? Math.floor(ageMin / 60) : 0;
  const agoText =
    ageMin === null ? null : hours > 0 ? `${hours} h ${ageMin % 60} min` : `${ageMin} min`;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6">
      <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div className="text-sm">
          <p className="font-semibold text-amber-200">{t("home.stale.title")}</p>
          <p className="mt-1 text-muted-foreground">
            {ageMin === null
              ? t("home.stale.noData")
              : t("home.stale.oldData", { ago: agoText ?? "" })}
            {t("home.stale.willDisappear")}
          </p>
        </div>
      </div>
    </section>
  );
}
