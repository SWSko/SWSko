import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Map as MapIcon, Plus, CloudSun, Thermometer } from "lucide-react";
import { countryFromPath, countryPath } from "@/lib/countries";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import { useT } from "@/i18n";
import { mapLinksFor } from "./nav-config";

/** Spodná lišta pre mobil: najčastejšie cesty na dosah palca. Od šírky sm sa skryje. */
export default function BottomNav() {
  const t = useT();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [homeCountry] = useHomeCountry();
  const country = pathname === "/" ? homeCountry : countryFromPath(pathname);

  if (pathname.startsWith("/widget")) return null;

  const items = [
    // Úvod je vždy "/", krajinu si pamätá sám (/cz a podobné neexistujú).
    { to: "/", label: t("nav.home"), icon: Home, exact: true },
    // „Mapy“ otvára radar, aj keď je v lište prvá Družica
    { to: mapLinksFor(country).find((m) => m.labelKey === "map.radar")!.to, label: t("nav.maps"), icon: MapIcon },
    { to: countryPath(country, "/hlasenia"), label: t("nav.bottom.report"), icon: Plus, primary: true },
    {
      to: country === "SK" ? "/predpovede" : countryPath(country, "/predpoved-okresy"),
      label: t("nav.bottom.forecast"),
      icon: CloudSun,
    },
    { to: countryPath(country, "/pocasie"), label: t("nav.bottom.stations"), icon: Thermometer },
  ];

  return (
    <>
      {/* Rezerva, aby lišta neprekryla koniec stránky. */}
      <div aria-hidden="true" className="h-16 sm:hidden" />
      <nav
        aria-label={t("common.menu")}
        className="sws-bottom-nav fixed inset-x-0 bottom-0 z-[1500] grid h-16 grid-cols-5 border-t border-border/60 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      >
        {items.map(({ to, label, icon: Icon, primary, exact }) => (
          <Link
            key={label}
            to={to}
            activeOptions={{ exact: !!exact }}
            className="flex min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground"
            activeProps={{ className: "text-primary" }}
          >
            {primary ? (
              <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow">
                <Icon className="h-6 w-6" />
              </span>
            ) : (
              <Icon className="h-5 w-5" />
            )}
            <span className="truncate">{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
