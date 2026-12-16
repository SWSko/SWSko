import { useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Flame, Snowflake } from "lucide-react";
import { getSkObservations } from "@/lib/observations.functions";
import type { StationReading } from "@/lib/station-types";
import { isExcludedFromTemp } from "@/lib/shmu-stations";
import { useT } from "@/i18n";
import { fmtC } from "@/lib/format-num";

function Row({ r, rank }: { r: StationReading; rank: number }) {
  return (
    <li className="flex items-center gap-2 py-1.5 text-sm">
      <span className="w-5 shrink-0 text-right text-xs text-muted-foreground">{rank}.</span>
      <span className="min-w-0 flex-1 truncate">{r.name}</span>
      <span className="shrink-0 font-semibold tabular-nums">{fmtC(r.temp)}</span>
    </li>
  );
}

/** Rebríček aktuálne najteplejších a najchladnejších staníc na Slovensku. */
export default function TopStations() {
  const t = useT();
  const fetchObs = useServerFn(getSkObservations);
  const { data } = useQuery({
    queryKey: ["sk-observations"],
    queryFn: () => fetchObs(),
    refetchInterval: 10 * 60_000,
    staleTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const { hottest, coldest } = useMemo(() => {
    const list = (data ?? [])
      .filter((r) => !isExcludedFromTemp(r.name))
      .sort((a, b) => b.temp - a.temp);
    return { hottest: list.slice(0, 5), coldest: [...list].reverse().slice(0, 5) };
  }, [data]);

  if (hottest.length === 0) return null;

  return (
    <div className="mb-6 grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-border bg-card/60 p-4">
        <h2 className="mb-0.5 flex items-center gap-2 text-sm font-semibold">
          <Flame className="h-4 w-4 text-orange-400" />
          {t("home.top.hottestTitle")}
        </h2>
        <p className="mb-2 text-[11px] text-muted-foreground">{t("home.top.excludeMountains")}</p>
        <ol>
          {hottest.map((r, i) => (
            <Row key={r.id} r={r} rank={i + 1} />
          ))}
        </ol>
      </div>
      <div className="rounded-xl border border-border bg-card/60 p-4">
        <h2 className="mb-0.5 flex items-center gap-2 text-sm font-semibold">
          <Snowflake className="h-4 w-4 text-sky-400" />
          {t("home.top.coldestTitle")}
        </h2>
        <p className="mb-2 text-[11px] text-muted-foreground">{t("home.top.excludeMountains")}</p>
        <ol>
          {coldest.map((r, i) => (
            <Row key={r.id} r={r} rank={i + 1} />
          ))}
        </ol>
      </div>
    </div>
  );
}
