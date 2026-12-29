import { Link } from "@tanstack/react-router";
import { CloudSun, MapPin, Map as MapIcon } from "lucide-react";

export type ForecastTab = "place" | "sws" | "maps";

/** Karty predpovedí (len SK): moje miesto, predpoveď tímu pre Slovensko a mapy modelov. */
const TABS = [
  { id: "place", to: "/predpoved-okresy", label: "Moja obec", Icon: MapPin },
  { id: "sws", to: "/predpovede", label: "Slovensko", Icon: CloudSun },
  { id: "maps", to: "/model-aladin", label: "Mapy", Icon: MapIcon },
] as const;

export default function ForecastTabs({
  active,
  className = "",
}: {
  active: ForecastTab;
  className?: string;
}) {
  return (
    <nav
      aria-label="Typ predpovede"
      className={`grid w-full grid-cols-3 gap-1 rounded-lg border border-border bg-muted/60 p-1 sm:w-[28rem] ${className}`}
    >
      {TABS.map(({ id, to, label, Icon }) => (
        <Link
          key={id}
          to={to}
          aria-current={active === id ? "page" : undefined}
          className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-md px-1 py-2.5 text-sm font-semibold transition-colors ${
            active === id
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
