import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { mapLinksFor } from "./nav-config";
import { countryFromPath } from "@/lib/countries";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import { useT } from "@/i18n";

/**
 * Na mobile sa pás pri posune nadol skryje a pri posune nahor (alebo navrchu stránky) vráti –
 * viac miesta pre obsah. Na PC je vždy viditeľný.
 */
function useHideOnScroll(): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (window.innerWidth >= 640 || y < 80) setHidden(false);
      else if (y - last > 6) setHidden(true);
      else if (last - y > 6) setHidden(false);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return hidden;
}

/** Stály pás máp pod hlavičkou — odkazy vždy pre krajinu, v ktorej používateľ je. */
export default function MapBar() {
  const hidden = useHideOnScroll();
  const t = useT();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [homeCountry] = useHomeCountry();
  const country = pathname === "/" ? homeCountry : countryFromPath(pathname);
  const links = mapLinksFor(country);

  return (
    <div
      className={`sticky top-16 z-[1990] border-b border-border/60 bg-background transition-transform duration-200 ${
        hidden ? "-translate-y-full sm:translate-y-0" : "translate-y-0"
      }`}
    >
      <div className="bg-card/40">
        <nav
          aria-label={t("common.maps")}
          className={`mx-auto grid w-full max-w-[1600px] ${links.length > 7 ? "grid-cols-8" : "grid-cols-7"} items-stretch gap-0.5 px-1 py-1.5 sm:flex sm:items-center sm:justify-center sm:gap-1 sm:px-6 sm:py-1.5`}
        >
          {links.map(({ to, labelKey, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              data-map={labelKey}
              // /pocasie/okres je predpoveď, nie mapa teploty
              activeOptions={
                to.endsWith("/pocasie") ? { exact: true, includeSearch: false } : undefined
              }
              className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-transparent px-0.5 py-1.5 text-[10px] font-medium leading-none text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground active:bg-accent sm:flex-row sm:gap-1.5 sm:whitespace-nowrap sm:rounded-md sm:px-2.5 sm:py-1.5 sm:text-sm sm:font-semibold sm:leading-tight"
              activeProps={{
                className:
                  "bg-primary text-primary-foreground shadow-glow hover:bg-primary hover:text-primary-foreground",
              }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t(labelKey)}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
