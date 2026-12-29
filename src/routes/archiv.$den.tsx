import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2Icon } from "lucide-react";
import { ArchiveDay } from "@/components/WeatherArchive";
import { longDay } from "@/lib/long-day";
import { getWeatherDay } from "@/lib/weather-days.functions";

const isDay = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

export const Route = createFileRoute("/archiv/$den")({
  beforeLoad: ({ params }) => {
    if (!isDay(params.den)) throw notFound();
  },
  head: ({ params }) => {
    if (!isDay(params.den)) return {};
    const title = `Počasie na Slovensku ${longDay(params.den)}`;
    const description = `${title}: najvyššia a najnižšia teplota, zrážky, vietor, blesky a hlásenia ľudí.`;
    const url = `https://swsko.sk/archiv/${params.den}`;
    return {
      meta: [
        { title: `${title} — SWS` },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: ArchiveDayPage,
});

function ArchiveDayPage() {
  const { den } = Route.useParams();
  const fetchDay = useServerFn(getWeatherDay);
  const { data, isLoading, error } = useQuery({
    queryKey: ["weather-day", den],
    queryFn: () => fetchDay({ data: { day: den } }),
    staleTime: 10 * 60_000,
  });
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        to="/archiv"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Archív počasia
      </Link>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight first-letter:uppercase sm:text-3xl">
        {longDay(den)}
      </h1>
      {isLoading && (
        <div className="mt-10 flex justify-center">
          <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Deň sa nepodarilo načítať. Skús to o chvíľu znova.
        </p>
      )}
      {data && <ArchiveDay data={data} />}
    </div>
  );
}
