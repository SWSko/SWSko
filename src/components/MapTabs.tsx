import { Link } from "@tanstack/react-router";
import { CloudRain, MapPin, Radar, Wind, Zap } from "lucide-react";

const TABS = [
  { to: "/radar", label: "Radar", icon: Radar },
  { to: "/zrazky", label: "Zrážky", icon: CloudRain },
  { to: "/blesky", label: "Blesky", icon: Zap },
  { to: "/vietor", label: "Vietor", icon: Wind },
  { to: "/hlasenia", label: "Hlásenia", icon: MapPin },
] as const;

/** Spoločný prepínač medzi mapami — rovnaké ovládanie na každej mapovej stránke. */
export default function MapTabs() {
  return (
    <nav
      aria-label="Prepínač máp"
      className="mb-5 grid grid-cols-5 gap-1 rounded-xl border border-border bg-card/60 p-1 backdrop-blur sm:flex sm:flex-wrap"
    >
      {TABS.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px] font-medium leading-tight text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm"
          activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
