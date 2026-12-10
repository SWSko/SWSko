import { Link } from "@tanstack/react-router";
import { BarChart3, CloudSun } from "lucide-react";

/** Prepínač medzi predpoveďou tímu SWS a automatickými modelmi podľa okresov (len SK). */
export default function ForecastTabs({
  active,
  className = "",
}: {
  active: "sws" | "models";
  className?: string;
}) {
  const tab = (on: boolean) =>
    `inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors sm:flex-none ${
      on ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
    }`;
  return (
    <nav
      aria-label="Typ predpovede"
      className={`flex w-full gap-1 rounded-lg border border-border bg-muted/60 p-1 sm:inline-flex sm:w-auto ${className}`}
    >
      <Link
        to="/predpovede"
        className={tab(active === "sws")}
        aria-current={active === "sws" ? "page" : undefined}
      >
        <CloudSun className="h-4 w-4" />
        Predpoveď SWS
      </Link>
      <Link
        to="/predpoved-okresy"
        search={{ okres: undefined }}
        className={tab(active === "models")}
        aria-current={active === "models" ? "page" : undefined}
      >
        <BarChart3 className="h-4 w-4" />
        Modely<span className="hidden sm:inline"> podľa okresov</span>
      </Link>
    </nav>
  );
}
