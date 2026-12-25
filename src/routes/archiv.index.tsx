import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { HistoryIcon, Loader2Icon } from "lucide-react";
import { ArchiveList } from "@/components/WeatherArchive";
import { usePageView } from "@/components/ViewCounter";
import { getWeatherArchive } from "@/lib/weather-days.functions";
import { LIMITS } from "@/lib/weather-days";

const DESCRIPTION =
  "Dni s výrazným počasím na Slovensku: búrky, silný vietor, výdatné zrážky, horúčavy a silné mrazy s nameranými hodnotami.";

export const Route = createFileRoute("/archiv/")({
  head: () => ({
    meta: [
      { title: "Archív výrazného počasia — Severe Weather Slovakia" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Archív výrazného počasia — SWS" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/archiv" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/archiv" }],
  }),
  component: ArchivePage,
});

function ArchivePage() {
  usePageView("page", "archiv");
  const fetchArchive = useServerFn(getWeatherArchive);
  const { data, isLoading, error } = useQuery({
    queryKey: ["weather-archive"],
    queryFn: () => fetchArchive(),
    staleTime: 10 * 60_000,
  });
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <HistoryIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Archív počasia</h1>
          <p className="text-sm text-muted-foreground">
            Dni, keď sa na Slovensku dialo niečo výrazné ·{" "}
            <Link to="/bleskova-bilancia" className="text-primary hover:underline">
              blesková bilancia
            </Link>
          </p>
        </div>
      </header>
      {isLoading && (
        <div className="mt-10 flex justify-center">
          <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Archív sa nepodarilo načítať. Skús to o chvíľu znova.
        </p>
      )}
      {data && <ArchiveList days={data} />}
      <p className="mt-6 text-xs text-muted-foreground">
        Deň zaradíme, keď padne aspoň jedna hranica: {LIMITS.strikes} výbojov, {LIMITS.stormReports}{" "}
        hlásení búrok a krúp, náraz vetra {LIMITS.gust} km/h, {LIMITS.precip} mm zrážok, teplota{" "}
        {LIMITS.heat} °C, mráz −{-LIMITS.frost} °C alebo {LIMITS.reports} hlásení od ľudí. Teploty,
        zrážky a vietor sú zo staníc SHMÚ mimo vysokých hôr, blesky z Blitzortung.org.
      </p>
    </div>
  );
}
