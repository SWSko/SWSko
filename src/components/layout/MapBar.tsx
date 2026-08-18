import { Link } from "@tanstack/react-router";
import { MAP_BAR_LINKS } from "./nav-config";

/** Stály pás máp pod hlavičkou — štyri samostatné odkazy, dostupných z každej stránky. */
export default function MapBar() {
  return (
    <div className="border-t border-border/60 bg-card/40">
      <nav
        aria-label="Mapy"
        className="mx-auto grid w-full max-w-[1600px] grid-cols-5 items-stretch gap-0.5 px-2 py-1 sm:flex sm:items-center sm:justify-center sm:gap-1 sm:px-6 sm:py-1.5"
      >
        {MAP_BAR_LINKS.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 text-[10px] font-semibold leading-tight text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground sm:flex-row sm:gap-1.5 sm:whitespace-nowrap sm:px-2.5 sm:py-1.5 sm:text-sm"
            activeProps={{
              className: "bg-primary text-primary-foreground shadow-glow hover:bg-primary hover:text-primary-foreground",
            }}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
