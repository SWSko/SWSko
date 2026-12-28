import { useQuery } from "@tanstack/react-query";
import { getStationRecords } from "@/lib/station-records.functions";
import { useT } from "@/i18n";
import { fmtC } from "@/lib/format-num";
import { isUnverifiedTemp } from "@/lib/temp-quality";

function dt(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("sk-SK", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bratislava",
  }).format(new Date(iso));
}

function d(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("sk-SK", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "Europe/Bratislava",
  }).format(new Date(`${iso}T12:00:00Z`));
}

function Row({ label, value, when }: { label: string; value: string; when: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 rounded-md bg-background/50 px-3 py-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium text-foreground">
        {value}
        {when ? <span className="ml-2 text-xs text-muted-foreground">{when}</span> : null}
      </span>
    </div>
  );
}

/** Rekordy stanice od začiatku zberu dát. */
export default function StationRecords({ stationId }: { stationId: string }) {
  const t = useT();
  const { data, isLoading } = useQuery({
    queryKey: ["station-records", stationId],
    queryFn: () => getStationRecords({ data: { stationId } }),
    staleTime: 30 * 60_000,
  });

  if (isLoading) return <div className="h-24 animate-pulse rounded-md bg-background/50" />;
  if (!data) {
    return <p className="text-xs text-muted-foreground">{t("map.station.recordsUnavailable")}</p>;
  }

  const tempText = (v: number) =>
    isUnverifiedTemp(v) ? `${fmtC(v)} (${t("map.station.unverified")})` : fmtC(v);
  const rows: Array<[string, string, string]> = [];
  if (data.maxTemp != null)
    rows.push([t("map.station.recordMaxTemp"), tempText(data.maxTemp), dt(data.maxTempAt)]);
  if (data.minTemp != null)
    rows.push([t("map.station.recordMinTemp"), tempText(data.minTemp), dt(data.minTempAt)]);
  if (data.maxGust != null)
    rows.push([
      t("map.station.recordMaxGust"),
      `${data.maxGust.toFixed(1)} m/s (${Math.round(data.maxGust * 3.6)} km/h)`,
      dt(data.maxGustAt),
    ]);
  if (data.maxRainDay != null)
    rows.push([
      t("map.station.recordMaxRainDay"),
      `${data.maxRainDay.toFixed(1)} mm`,
      d(data.maxRainDate),
    ]);

  if (!rows.length) {
    return <p className="text-xs text-muted-foreground">{t("map.station.notEnoughData")}</p>;
  }

  return (
    <div className="space-y-1.5">
      {rows.map(([l, v, w]) => (
        <Row key={l} label={l} value={v} when={w} />
      ))}
      {(isUnverifiedTemp(data.maxTemp) || isUnverifiedTemp(data.minTemp)) && (
        <p className="pt-1 text-[11px] text-muted-foreground">{t("map.station.unverifiedNote")}</p>
      )}
      {data.sinceDay && (
        <p className="pt-1 text-[11px] text-muted-foreground">
          {t("map.station.recordsSince", { date: d(data.sinceDay) })}
        </p>
      )}
    </div>
  );
}
