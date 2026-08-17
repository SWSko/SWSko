import { Link } from "@tanstack/react-router";
import { MAP_BAR_LINKS } from "./nav-config";

/** Stály pás máp pod hlavičkou — štyri samostatné odkazy, dostupných z každej stránky. */
export default function MapBar() {
  return (
    <div className="border-t border-border/60 bg-card/40">
      <nav
        aria-label="Mapy"
        className="relative mx-auto flex w-full max-w-[1600px] items-center gap-1 overflow-x-auto px-3 py-1.5 sm:px-6 lg:justify-center lg:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <span className="mr-1 hidden shrink-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground lg:inline lg:absolute lg:left-6 lg:top-1/2 lg:-translate-y-1/2">
          Mapy
        </span>
        {MAP_BAR_LINKS.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground sm:text-sm"
            activeProps={{
              className: "bg-primary text-primary-foreground shadow-glow hover:bg-primary hover:text-primary-foreground",
            }}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}