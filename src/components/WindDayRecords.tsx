import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MountainSnow, Wind } from "lucide-react";
import { useT } from "@/i18n";
import { getWindDayRecords } from "@/lib/day-records.functions";
import type { GustRecord } from "@/lib/day-records";
import { WIND_LEVEL_COLOR, toKmh, windLevel } from "@/lib/wind-constants";

const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("sk-SK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  });

function Card({
  icon: Icon,
  label,
  record,
}: {
  icon: typeof Wind;
  label: string;
  record: GustRecord | null;
}) {
  const t = useT();
  const level = record ? windLevel(record.value) : "none";
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-4">
      <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
        <Icon className="h-3.5 w-3.5 shrink-0 text-primary sm:h-4 sm:w-4" aria-hidden />
        {label}
      </p>
      <p
        className="mt-1 text-2xl font-extrabold tabular-nums sm:text-3xl"
        style={{ color: level === "none" ? undefined : WIND_LEVEL_COLOR[level] }}
      >
        {record ? `${toKmh(record.value)} km/h` : "—"}
      </p>
      <p className="truncate text-sm text-muted-foreground">{record?.name ?? "\u00a0"}</p>
      <p className="text-[10px] text-muted-foreground sm:text-[11px]">
        {record ? t("home.measuredAt", { time: hhmm(record.time) }) : "\u00a0"}
      </p>
    </div>
  );
}

/** Najsilnejší náraz dnešného dňa – celkovo a mimo horských staníc. */
export default function WindDayRecords() {
  const t = useT();
  const fetchRecords = useServerFn(getWindDayRecords);
  const { data, isPending } = useQuery({
    queryKey: ["wind-day-records"],
    queryFn: () => fetchRecords(),
    staleTime: 2 * 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  if (!isPending && !data?.all) return null;
  return (
    <div className="mb-4 grid grid-cols-2 gap-3" aria-busy={isPending}>
      <Card icon={Wind} label={t("map.wind.dayMax")} record={data?.all ?? null} />
      <Card icon={MountainSnow} label={t("map.wind.dayMaxLow")} record={data?.low ?? null} />
    </div>
  );
}
