import { Link, useRouterState } from "@tanstack/react-router";
import { mapLinksFor } from "./nav-config";
import { countryFromPath } from "@/lib/countries";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import { useT } from "@/i18n";

/** Stály pás máp pod hlavičkou — odkazy vždy pre krajinu, v ktorej používateľ je. */
export default function MapBar() {
  const t = useT();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [homeCountry] = useHomeCountry();
  const country = pathname === "/" ? homeCountry : countryFromPath(pathname);
  const links = mapLinksFor(country);

  return (
    <div className="border-t border-border/60 bg-card/40">
      <nav
        aria-label={t("common.maps")}
        className="mx-auto grid w-full max-w-[1600px] grid-cols-7 items-stretch gap-0.5 px-1 py-1.5 sm:flex sm:items-center sm:justify-center sm:gap-1 sm:px-6 sm:py-1.5"
      >
        {links.map(({ to, labelKey, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-transparent px-0.5 py-1.5 text-[10px] font-medium leading-none text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground active:bg-accent sm:flex-row sm:gap-1.5 sm:whitespace-nowrap sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-sm sm:font-semibold sm:leading-tight"
            activeProps={{
              className: "bg-primary text-primary-foreground shadow-glow hover:bg-primary hover:text-primary-foreground",
            }}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{t(labelKey)}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
