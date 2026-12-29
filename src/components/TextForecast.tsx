import { useQuery } from "@tanstack/react-query";
import { Bot } from "lucide-react";
import { fetchTextForecast } from "@/lib/text-forecast.data";
import { fetchOwnDistricts } from "@/lib/district-forecast.data";
import { forecastPoint } from "@/lib/district-lookup";
import type { CountryCode } from "@/lib/countries";

/** Automatický text z hodinových dát modelov na dnes, zajtra a pozajtra (bez úpravy meteorológom). */
export default function TextForecast({
  okres,
  country = "SK",
}: {
  okres: string;
  country?: CountryCode;
}) {
  const { data } = useQuery({
    queryKey: ["text-forecast", country, okres],
    // priamo z prehliadača: server zdieľa denný limit Open-Meteo s inými webmi na hostingu
    queryFn: async () => {
      const center = forecastPoint(country, okres);
      if (!center) throw new Error("Okres sa nenašiel.");
      const own = country === "SK" ? await fetchOwnDistricts() : [];
      return fetchTextForecast(
        center,
        own.map((x) => ({ name: x.model.short, data: x.data })),
      );
    },
    retry: 1,
    enabled: !!okres,
    staleTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });

  if (!data?.days.length) return null;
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
      <h2 className="mb-3 text-lg font-semibold">Predpoveď textom</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {data.days.map((d) => (
          <div key={d.date}>
            <h3 className="text-sm font-semibold text-primary">
              {d.label}{" "}
              <span className="font-normal text-muted-foreground">
                {/* dnešný text platí od tejto chvíle, karta dňa za celý deň */}
                {d.label === "Dnes" ? "od teraz · " : ""}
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
            Automatický text primárne z modelu {data.mainModel ?? "ALADIN 2,3 km (ČHMÚ)"}, beh {run}
            , porovnaný s {data.models.join(", ")}. Hodiny mimo behu zo zhody týchto modelov. Bez
            úpravy meteorológom.
          </span>
        ) : (
          <span>
            Automatický text zo zhody modelov {data.models.join(", ")} – bez úpravy meteorológom.
            Predpoveď sa mení s každým novým výpočtom modelov.
          </span>
        )}
      </p>
    </div>
  );
}
