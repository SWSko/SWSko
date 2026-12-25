import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2Icon, TargetIcon } from "lucide-react";
import ForecastAccuracyView from "@/components/ForecastAccuracyView";
import { usePageView } from "@/components/ViewCounter";
import { ACCURACY_PERIODS, type AccuracyPeriod } from "@/lib/forecast-accuracy";
import { getForecastAccuracy } from "@/lib/forecast-accuracy.functions";

const TITLE = "Úspešnosť predpovedí počasia — Severe Weather Slovakia";
const DESCRIPTION =
  "Ako presné boli predpovede počasia na Slovensku za posledný týždeň a mesiac: chyba teploty, trafený dážď a porovnanie modelov s meraním staníc.";

export const Route = createFileRoute("/uspesnost")({
  validateSearch: (search: Record<string, unknown>): { dni?: AccuracyPeriod } =>
    Number(search["dni"]) === 30 ? { dni: 30 } : {},
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Úspešnosť predpovedí počasia — SWS" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://swsko.sk/uspesnost" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://swsko.sk/uspesnost" }],
  }),
  component: AccuracyPage,
});

function AccuracyPage() {
  usePageView("page", "uspesnost");
  const { dni } = Route.useSearch();
  const days: AccuracyPeriod = dni ?? 7;
  const navigate = Route.useNavigate();
  const fetchAccuracy = useServerFn(getForecastAccuracy);
  const { data, isLoading, error } = useQuery({
    queryKey: ["forecast-accuracy", days],
    queryFn: () => fetchAccuracy({ data: { days } }),
    staleTime: 30 * 60_000,
    placeholderData: keepPreviousData,
  });

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <TargetIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Úspešnosť predpovedí
          </h1>
          <p className="text-sm text-muted-foreground">
            Predpoveď na ďalší deň oproti tomu, čo namerali stanice ·{" "}
            <Link
              to="/predpoved-okresy"
              search={{ okres: undefined }}
              className="text-primary hover:underline"
            >
              predpoveď pre okresy
            </Link>
          </p>
        </div>
      </header>

      <div
        role="group"
        aria-label="Obdobie"
        className="mt-6 inline-flex rounded-lg border border-border/60 p-0.5"
      >
        {ACCURACY_PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={days === p}
            onClick={() =>
              navigate({ to: ".", search: p === 30 ? { dni: 30 } : {}, replace: true })
            }
            className={`min-h-10 rounded-md px-3 text-sm transition-colors ${
              days === p
                ? "bg-primary/15 text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Posledných {p} dní
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="mt-10 flex justify-center">
          <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <p className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          Vyhodnotenie sa nepodarilo načítať. Skús to o chvíľu znova.
        </p>
      )}
      {data && <ForecastAccuracyView data={data} />}
    </div>
  );
}
