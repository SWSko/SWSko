import { Link } from "@tanstack/react-router";
import { BarChart3, CloudLightning, CloudSun, Map as MapIcon } from "lucide-react";

export type ForecastTab = "sws" | "models" | "aladin" | "icon-eu";

/** Prepínač predpovedí (len SK): tím SWS, modely podľa okresov a mapy modelov ALADIN a ICON-EU. */
export default function ForecastTabs({
  active,
  className = "",
}: {
  active: ForecastTab;
  className?: string;
}) {
  const tab = (on: boolean) =>
    `inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${
      on ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
    }`;
  const current = (id: ForecastTab) => (active === id ? ("page" as const) : undefined);
  return (
    <nav
      aria-label="Typ predpovede"
      className={`grid w-full grid-cols-2 gap-1 rounded-lg border border-border bg-muted/60 p-1 sm:inline-flex sm:w-auto ${className}`}
    >
      <Link to="/predpovede" className={tab(active === "sws")} aria-current={current("sws")}>
        <CloudSun className="h-4 w-4 shrink-0" />
        <span className="truncate">Predpoveď SWS</span>
      </Link>
      <Link
        to="/predpoved-okresy"
        search={{ okres: undefined }}
        className={tab(active === "models")}
        aria-current={current("models")}
      >
        <BarChart3 className="h-4 w-4 shrink-0" />
        <span className="truncate">
          Modely<span className="hidden min-[400px]:inline sm:inline"> podľa okresov</span>
        </span>
      </Link>
      <Link
        to="/model-aladin"
        search={{ model: undefined }}
        // bez tohto by ALADIN svietil aj pri ?model=icon-eu (zhoda cesty)
        activeOptions={{ explicitUndefined: true }}
        className={tab(active === "aladin")}
        aria-current={current("aladin")}
      >
        <CloudLightning className="h-4 w-4 shrink-0" />
        <span className="truncate">Mapy ALADIN</span>
      </Link>
      <Link
        to="/model-aladin"
        search={{ model: "icon-eu" }}
        className={tab(active === "icon-eu")}
        aria-current={current("icon-eu")}
      >
        <MapIcon className="h-4 w-4 shrink-0" />
        <span className="truncate">Mapy ICON-EU</span>
      </Link>
    </nav>
  );
}
