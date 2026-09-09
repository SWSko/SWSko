import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { CloudRain, CloudSun, Umbrella } from "lucide-react";
import { getNowcast } from "@/lib/nowcast.functions";
import type { CountryCode } from "@/lib/countries";

function intensityLabel(mmH: number): string {
  if (mmH >= 20) return "prívalový dážď";
  if (mmH >= 7) return "výdatný dážď";
  if (mmH >= 2) return "mierny dážď";
  return "slabý dážď";
}

/** Krátkodobé upozornenie na zrážky pre okres (horizont 2 hodiny, krok 15 min). */
export default function RainNowcast({
  okres,
  country = "SK",
}: {
  okres: string;
  country?: CountryCode;
}) {
  const fetchNow = useServerFn(getNowcast);
  const { data } = useQuery({
    queryKey: ["nowcast", country, okres],
    queryFn: () => fetchNow({ data: { okres, country } }),
    enabled: !!okres,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (!data) return null;

  const dry = !data.rainingNow && data.startsInMin === null;

  const text = data.rainingNow
    ? data.endsInMin !== null
      ? `Prší (${intensityLabel(data.peakMmH)}) · zrážky by mali ustať približne o ${data.endsInMin} min`
      : `Prší (${intensityLabel(data.peakMmH)}) · zrážky pretrvávajú aj v najbližších 2 hodinách`
    : data.startsInMin !== null
      ? data.startsInMin === 0
        ? `Zrážky začínajú práve teraz · očakávaný ${intensityLabel(data.peakMmH)}`
        : `Zrážky očakávame približne o ${data.startsInMin} min · ${intensityLabel(data.peakMmH)}`
      : "V najbližších 2 hodinách sa zrážky neočakávajú";

  const Icon = dry ? CloudSun : data.rainingNow ? Umbrella : CloudRain;

  const max = Math.max(0.3, ...data.steps.map((s) => s.mm));

  return (
    <div
      className={`rounded-xl border px-3 py-2.5 ${
        dry ? "border-border/70 bg-card/60" : "border-sky-500/40 bg-sky-500/10"
      }`}
    >
      <div className="flex items-center gap-2 text-sm">
        <Icon className={`h-4 w-4 shrink-0 ${dry ? "text-muted-foreground" : "text-sky-400"}`} />
        <span className="font-medium text-foreground">{text}</span>
      </div>

      {!dry ? (
        <>
          <div className="mt-2 flex h-8 items-end gap-[3px]" aria-hidden>
            {data.steps.map((s) => (
              <div
                key={s.time}
                title={`${new Date(s.time).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" })} · ${s.mm.toFixed(1)} mm`}
                className="flex-1 rounded-sm bg-sky-500/70"
                style={{ height: `${Math.max(6, (s.mm / max) * 100)}%` }}
              />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>teraz</span>
            <span>+2 h · zdroj Open-Meteo, krok 15 min</span>
          </div>
        </>
      ) : null}
    </div>
  );
}
