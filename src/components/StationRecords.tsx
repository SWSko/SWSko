import { useQuery } from "@tanstack/react-query";
import { getStationRecords } from "@/lib/station-records.functions";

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
  const { data, isLoading } = useQuery({
    queryKey: ["station-records", stationId],
    queryFn: () => getStationRecords({ data: { stationId } }),
    staleTime: 30 * 60_000,
  });

  if (isLoading) return <div className="h-24 animate-pulse rounded-md bg-background/50" />;
  if (!data) {
    return (
      <p className="text-xs text-muted-foreground">
        Rekordy sa prepočítavajú raz denne — pre túto stanicu zatiaľ nie sú k dispozícii.
      </p>
    );
  }

  const rows: Array<[string, string, string]> = [];
  if (data.maxTemp != null)
    rows.push(["Najvyššia teplota", `${data.maxTemp.toFixed(1)} °C`, dt(data.maxTempAt)]);
  if (data.minTemp != null)
    rows.push(["Najnižšia teplota", `${data.minTemp.toFixed(1)} °C`, dt(data.minTempAt)]);
  if (data.maxGust != null)
    rows.push([
      "Najsilnejší náraz vetra",
      `${data.maxGust.toFixed(1)} m/s (${Math.round(data.maxGust * 3.6)} km/h)`,
      dt(data.maxGustAt),
    ]);
  if (data.maxRainDay != null)
    rows.push([
      "Najvyšší denný úhrn zrážok",
      `${data.maxRainDay.toFixed(1)} mm`,
      d(data.maxRainDate),
    ]);

  if (!rows.length) {
    return <p className="text-xs text-muted-foreground">Zatiaľ nemáme dosť nameraných dát.</p>;
  }

  return (
    <div className="space-y-1.5">
      {rows.map(([l, v, w]) => (
        <Row key={l} label={l} value={v} when={w} />
      ))}
      {data.sinceDay && (
        <p className="pt-1 text-[11px] text-muted-foreground">
          Rekordy sú počítané z našich záznamov od {d(data.sinceDay)}. Denný úhrn zrážok je
          orientačný (10-minútové vzorkovanie).
        </p>
      )}
    </div>
  );
}