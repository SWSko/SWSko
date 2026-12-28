import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, ThermometerSnowflake, ThermometerSun } from "lucide-react";
import { listDailyExtremesHistory } from "@/lib/observations.functions";
import { fmtC } from "@/lib/format-num";
import { isUnverifiedTemp } from "@/lib/temp-quality";

function dayLabel(iso: string): string {
  return new Intl.DateTimeFormat("sk-SK", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).format(new Date(`${iso}T12:00:00Z`));
}

function timeLabel(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  }).format(new Date(iso));
}

/** História denných teplotných maxím a miním s miestom merania. */
export default function TempHistoryTable() {
  const fetchHistory = useServerFn(listDailyExtremesHistory);
  const { data, isLoading } = useQuery({
    queryKey: ["sk-daily-extremes-history"],
    queryFn: () => fetchHistory(),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Načítavam históriu…
      </div>
    );
  }

  if (!data?.length) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        História sa práve dopĺňa — údaje sa zobrazia po prvom prepočte.
      </p>
    );
  }

  const unverified = data.some((r) => isUnverifiedTemp(r.max_temp) || isUnverifiedTemp(r.min_temp));
  return (
    <>
      <div className="overflow-hidden rounded-xl border border-border bg-card/60 backdrop-blur">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Deň</th>
              <th className="px-3 py-2 text-left font-medium">Najvyššia</th>
              <th className="px-3 py-2 text-left font-medium">Najnižšia</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.day} className="border-t border-border/60">
                <td className="whitespace-nowrap px-3 py-2 font-medium">{dayLabel(row.day)}</td>
                <td className="px-3 py-2">
                  {row.max_temp != null ? (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <ThermometerSun className="h-4 w-4 shrink-0 text-orange-400" />
                      <span className="font-semibold text-orange-400">{fmtC(row.max_temp)}</span>
                      {isUnverifiedTemp(row.max_temp) ? (
                        <span className="text-xs text-amber-500">neoverené</span>
                      ) : null}
                      <span className="text-muted-foreground">
                        {row.max_name} · {timeLabel(row.max_time)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  {row.min_temp != null ? (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <ThermometerSnowflake className="h-4 w-4 shrink-0 text-sky-400" />
                      <span className="font-semibold text-sky-400">{fmtC(row.min_temp)}</span>
                      {isUnverifiedTemp(row.min_temp) ? (
                        <span className="text-xs text-amber-500">neoverené</span>
                      ) : null}
                      <span className="text-muted-foreground">
                        {row.min_name} · {timeLabel(row.min_time)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {unverified ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Neoverené: hodnota zo stanice prekonáva úradný rekord Slovenska (40,3 °C alebo −41 °C).
        </p>
      ) : null}
    </>
  );
}
