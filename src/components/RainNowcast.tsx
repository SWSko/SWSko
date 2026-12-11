import { useQuery } from "@tanstack/react-query";
import { CloudRain, CloudSun, Umbrella } from "lucide-react";
import { fetchNowcast } from "@/lib/nowcast.data";
import { findDistrict } from "@/lib/district-lookup";
import type { CountryCode } from "@/lib/countries";
import { useT } from "@/i18n";
import type { TranslationKey } from "@/i18n/dictionaries";

function intensityLabel(
  mmH: number,
  t: (k: TranslationKey, vars?: Record<string, string | number>) => string,
): string {
  if (mmH >= 35) return t("map.nowcast.intensity.cloudburst");
  if (mmH >= 20) return t("map.nowcast.intensity.torrential");
  if (mmH >= 7) return t("map.nowcast.intensity.heavy");
  if (mmH >= 2) return t("map.nowcast.intensity.moderate");
  if (mmH >= 0.5) return t("map.nowcast.intensity.light");
  return t("map.nowcast.intensity.veryLight");
}

/** Krátkodobé upozornenie na zrážky pre okres (horizont 2 hodiny, krok 15 min). */
export default function RainNowcast({
  okres,
  country = "SK",
}: {
  okres: string;
  country?: CountryCode;
}) {
  const t = useT();
  const { data } = useQuery({
    queryKey: ["nowcast", country, okres],
    // priamo z prehliadača: server zdieľa denný limit Open-Meteo s inými webmi na hostingu
    queryFn: async () => {
      const center = findDistrict(country, okres);
      if (!center) return null;
      try {
        return await fetchNowcast(center);
      } catch {
        return null; // zdroj dočasne nedostupný – radšej nič nezobrazíme
      }
    },
    enabled: !!okres,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (!data) return null;

  const dry = !data.rainingNow && data.startsInMin === null;

  const text = data.rainingNow
    ? data.endsInMin !== null
      ? t("map.nowcast.rainingEndsIn", {
          intensity: intensityLabel(data.peakMmH, t),
          min: data.endsInMin,
        })
      : t("map.nowcast.rainingContinues", { intensity: intensityLabel(data.peakMmH, t) })
    : data.startsInMin !== null
      ? data.startsInMin === 0
        ? t("map.nowcast.startingNow", { intensity: intensityLabel(data.peakMmH, t) })
        : t("map.nowcast.startingIn", {
            min: data.startsInMin,
            intensity: intensityLabel(data.peakMmH, t),
          })
      : t("map.nowcast.noneExpected");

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
            <span>{t("map.nowcast.now")}</span>
            <span>{t("map.nowcast.footer")}</span>
          </div>
        </>
      ) : null}
    </div>
  );
}
