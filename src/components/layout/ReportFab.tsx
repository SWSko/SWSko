import { Link, useRouterState } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { countryFromPath, countryPath } from "@/lib/countries";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import { useT } from "@/i18n";

/** Triedy plávajúceho „+“ (pridať hlásenie) – na mobile v strede dole, menšie. */
export const REPORT_FAB_CLASS =
  "sws-report-fab fixed bottom-4 left-1/2 z-[1100] -translate-x-1/2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition hover:scale-105 active:scale-95 mb-[env(safe-area-inset-bottom)] sm:left-auto sm:right-6 sm:bottom-6 sm:translate-x-0 sm:h-14 sm:w-14";

/**
 * Tlačidlo „+“ na mobile na každej stránke – otvorí formulár nového hlásenia.
 * Na stránkach hlásení má vlastné tlačidlo (otvára formulár priamo).
 */
export default function ReportFab() {
  const t = useT();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [homeCountry] = useHomeCountry();
  if (/^\/(widget|deti|auth|reset-password|admin)(\/|$)/.test(pathname)) return null;
  if (/^(\/(cz|at|pl|hu))?\/hlasenia\/?$/.test(pathname)) return null;
  const country = pathname === "/" ? homeCountry : countryFromPath(pathname);

  return (
    <>
      {/* Rezerva, aby tlačidlo neprekrylo koniec stránky. */}
      <div aria-hidden="true" className="h-16 sm:hidden" />
      <Link
      to={countryPath(country, "/hlasenia")}
      search={{ nove: 1 } as never}
      aria-label={t("map.page.reports.addBtn")}
      className={`${REPORT_FAB_CLASS} sm:hidden`}
    >
      <Plus className="h-6 w-6" />
      </Link>
    </>
  );
}
