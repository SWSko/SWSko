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
      className="mb-5 -mx-1 flex gap-1 overflow-x-auto rounded-xl border border-border bg-card/60 p-1 backdrop-blur"
    >
      {TABS.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}
        >
          <Icon className="h-4 w-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
