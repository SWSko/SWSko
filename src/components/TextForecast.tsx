import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bot } from "lucide-react";
import { getTextForecast } from "@/lib/text-forecast.functions";
import type { CountryCode } from "@/lib/countries";

/** Automatický text z hodinových dát modelov na dnes, zajtra a pozajtra (bez úpravy meteorológom). */
export default function TextForecast({
  okres,
  country = "SK",
  compact = false,
}: {
  okres: string;
  country?: CountryCode;
  /** úvodná stránka: len dnes a zajtra + odkaz na celú predpoveď */
  compact?: boolean;
}) {
  const fetchText = useServerFn(getTextForecast);
  const { data } = useQuery({
    queryKey: ["text-forecast", country, okres],
    queryFn: async () => {
      try {
        return await fetchText({ data: { okres, country } });
      } catch {
        // server môže Open-Meteo odmietnuť (limit) – načítame priamo v prehliadači
        const [{ fetchTextForecast }, { fetchAladinDistricts }, { forecastPoint }] =
          await Promise.all([
            import("@/lib/text-forecast.data"),
            import("@/lib/district-forecast.data"),
            import("@/lib/district-lookup"),
          ]);
        const center = forecastPoint(country, okres);
        if (!center) throw new Error("Okres sa nenašiel.");
        return fetchTextForecast(center, country === "SK" ? await fetchAladinDistricts() : null);
      }
    },
    retry: 1,
    enabled: !!okres,
    staleTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (!data?.days.length) return null;
  const days = compact ? data.days.slice(0, 2) : data.days;
  const run = data.aladinRun
    ? new Date(data.aladinRun).toLocaleString("sk-SK", {
        day: "numeric",
        month: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Bratislava",
      })
    : null;

  return (
    <div className="rounded-xl border border-border bg-card/60 p-4">
      <h2 className={`mb-3 font-semibold ${compact ? "text-base" : "text-lg"}`}>
        Okres {data.okres} – predpoveď textom
      </h2>
      <div className={`grid gap-3 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
        {days.map((d) => (
          <div key={d.date}>
            <h3 className="text-sm font-semibold text-primary">
              {d.label}{" "}
              <span className="font-normal text-muted-foreground">
                {new Date(`${d.date}T12:00:00`).toLocaleDateString("sk-SK", {
                  weekday: "long",
                  day: "numeric",
                  month: "numeric",
                })}
              </span>
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-foreground/90">{d.text.join(" ")}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted-foreground">
        <Bot className="mt-px h-3.5 w-3.5 shrink-0" />
        {run ? (
          <span>
            Automatický text primárne z modelu ALADIN 2,3 km (ČHMÚ), beh {run}, porovnaný s{" "}
            {data.models.join(", ")}. Hodiny mimo behu ALADIN zo zhody týchto modelov. Bez úpravy
            meteorológom.
          </span>
        ) : (
          <span>
            Automatický text zo zhody modelov {data.models.join(", ")} – bez úpravy meteorológom.
            Predpoveď sa mení s každým novým výpočtom modelov.
          </span>
        )}
      </p>
      {compact ? (
        <Link
          to="/predpoved-okresy"
          search={{ okres: data.okres }}
          className="mt-2 inline-block text-sm font-semibold text-primary hover:underline"
        >
          Celá predpoveď pre okres {data.okres} →
        </Link>
      ) : null}
    </div>
  );
}
