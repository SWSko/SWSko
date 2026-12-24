import { Link, useRouterState } from "@tanstack/react-router";
import { Bug, Crosshair, Plus } from "lucide-react";
import { countryFromPath, countryPath } from "@/lib/countries";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import { useT } from "@/i18n";

/** Triedy plávajúceho „+“ (pridať hlásenie) – na mobile v strede spodnej lišty, na PC s textom. */
export const REPORT_FAB_CLASS =
  "sws-report-fab fixed bottom-6 left-1/2 z-[1100] -translate-x-1/2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition hover:scale-105 active:scale-95 mb-[env(safe-area-inset-bottom)] sm:left-auto sm:right-6 sm:bottom-6 sm:translate-x-0 sm:h-11 sm:w-auto sm:gap-2 sm:px-5 sm:text-sm sm:font-semibold";

const ITEM_CLASS =
  "group flex min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground";
/** Ikona v „čipe“ – ladí s plávajúcim „+“ v strede, aby lišta pôsobila ako jeden celok. */
const CHIP_CLASS =
  "inline-flex h-7 w-11 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/20 transition-colors group-hover:bg-primary/20";

/**
 * Spodná lišta na mobile: Tu a teraz · „+“ (nové hlásenie) · Nahlásiť chybu.
 * Na stránkach hlásení má „+“ vlastné tlačidlo (otvára formulár priamo) na rovnakom mieste.
 */
export default function ReportFab() {
  const t = useT();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [homeCountry] = useHomeCountry();
  if (/^\/(widget|deti|auth|reset-password|admin)(\/|$)/.test(pathname)) return null;
  const onReportsPage = /^(\/(cz|at|pl|hu))?\/hlasenia\/?$/.test(pathname);
  const country = pathname === "/" ? homeCountry : countryFromPath(pathname);

  return (
    <>
      {/* Rezerva, aby lišta neprekryla koniec stránky. */}
      <div aria-hidden="true" className="h-16 sm:hidden" />
      <nav
        aria-label={t("nav.bottom.label")}
        className="sws-bottom-nav fixed inset-x-0 bottom-0 z-[1050] grid h-14 grid-cols-3 border-t border-border/60 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
        style={{ boxSizing: "content-box" }}
      >
        <Link to="/tu-a-teraz" className={ITEM_CLASS} activeProps={{ className: "text-primary" }}>
          <span className={CHIP_CLASS}>
            <Crosshair className="h-4 w-4" aria-hidden />
          </span>
          <span className="truncate">{t("home.hereNow.title")}</span>
        </Link>
        {/* stred patrí plávajúcemu „+“ */}
        <span className={ITEM_CLASS} aria-hidden="true">
          <span className="h-7 w-11" />
          <span className="truncate">{t("nav.bottom.report")}</span>
        </span>
        <Link
          to="/nahlasit-chybu"
          search={pathname === "/nahlasit-chybu" ? undefined : ({ z: pathname } as never)}
          className={ITEM_CLASS}
          activeProps={{ className: "text-primary" }}
        >
          <span className={CHIP_CLASS}>
            <Bug className="h-4 w-4" aria-hidden />
          </span>
          <span className="truncate">{t("nav.bottom.bug")}</span>
        </Link>
      </nav>
      {/* Počítač: plávajúce tlačidlá vpravo dole – nahlásiť jav a nahlásiť chybu. */}
      <div
        className={`sws-report-fab fixed right-6 z-[1100] hidden flex-col items-end gap-2 sm:flex ${onReportsPage ? "bottom-[4.75rem]" : "bottom-6"}`}
      >
        <Link
          to="/nahlasit-chybu"
          search={pathname === "/nahlasit-chybu" ? undefined : ({ z: pathname } as never)}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-elegant backdrop-blur transition-colors hover:text-foreground"
        >
          <Bug className="h-3.5 w-3.5" aria-hidden />
          {t("nav.bottom.bug")}
        </Link>
        {onReportsPage ? null : (
          <Link
            to={countryPath(country, "/hlasenia")}
            search={{ nove: 1 } as never}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-glow transition hover:scale-105 active:scale-95"
          >
            <Plus className="h-5 w-5" aria-hidden />
            {t("home.cta.addReport")}
          </Link>
        )}
      </div>
      {onReportsPage ? null : (
        <Link
          to={countryPath(country, "/hlasenia")}
          search={{ nove: 1 } as never}
          aria-label={t("map.page.reports.addBtn")}
          className={`${REPORT_FAB_CLASS} sm:hidden`}
        >
          <Plus className="h-6 w-6" />
        </Link>
      )}
    </>
  );
}
