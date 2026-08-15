import { Link } from "@tanstack/react-router";
import { CloudRain, MapPin, Wind, Zap } from "lucide-react";
import StaleDataNotice from "@/components/StaleDataNotice";

const TABS = [
  { to: "/zrazky", label: "Zrážky", icon: CloudRain },
  { to: "/blesky", label: "Blesky", icon: Zap },
  { to: "/vietor", label: "Vietor", icon: Wind },
  { to: "/hlasenia", label: "Hlásenia", icon: MapPin },
] as const;

/** Spoločný prepínač medzi mapami — rovnaké ovládanie na každej mapovej stránke. */
export default function MapTabs() {
  return (
    <>
    <nav
      aria-label="Prepínač máp"
      className="mb-5 grid grid-cols-4 gap-1.5 rounded-xl border border-primary/25 bg-card/80 p-1.5 shadow-elegant backdrop-blur sm:flex sm:flex-wrap"
    >
      {TABS.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2.5 text-[11px] font-semibold leading-tight text-muted-foreground transition-all hover:bg-accent hover:text-foreground sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm"
          activeProps={{ className: "bg-primary text-primary-foreground shadow-glow hover:bg-primary" }}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{label}</span>
        </Link>
      ))}
    </nav>
      <StaleDataNotice />
    </>
  );
}
