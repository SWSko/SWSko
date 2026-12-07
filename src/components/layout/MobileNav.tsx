import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { navFor, isLinkActive } from "./nav-config";
import { countryFromPath } from "@/lib/countries";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import CountrySwitcher from "./CountrySwitcher";
import { useT } from "@/i18n";

export default function MobileNav({
  onNavigate,
  pathname,
}: {
  onNavigate: () => void;
  pathname: string;
}) {
  const t = useT();
  const [homeCountry] = useHomeCountry();
  const country = pathname === "/" ? homeCountry : countryFromPath(pathname);
  const nav = navFor(country);
  const [openGroup, setOpenGroup] = useState<string | null>(() => {
    const found = nav.find(
      (e) => e.kind === "group" && e.items.some((i) => pathname.startsWith(i.to)),
    );
    return found && found.kind === "group" ? found.id : null;
  });

  return (
    <>
      <div className="mb-2 flex items-center gap-2 px-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t("common.country")}
        </span>
        <CountrySwitcher />
      </div>

      {nav.map((entry) =>
        entry.kind === "link" ? (
          <Link
            key={entry.to}
            to={entry.to}
            onClick={onNavigate}
            className={`block rounded-md px-3 py-2 text-sm font-medium ${
              isLinkActive(entry, pathname)
                ? "bg-accent/60 text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(entry.labelKey)}
          </Link>
        ) : (
          <div key={entry.id}>
            <button
              type="button"
              aria-expanded={openGroup === entry.id}
              onClick={() => setOpenGroup((g) => (g === entry.id ? null : entry.id))}
              className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                entry.items.some((i) => pathname.startsWith(i.to))
                  ? "bg-accent/60 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(entry.labelKey)}
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  openGroup === entry.id ? "rotate-180" : ""
                }`}
              />
            </button>
            {openGroup === entry.id ? (
              <div className="ml-3 mt-1 space-y-0.5 border-l border-border/60 pl-2">
                {entry.items.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    activeProps={{ className: "text-primary bg-accent/60" }}
                    inactiveProps={{ className: "text-muted-foreground hover:text-foreground" }}
                    className="block rounded-md px-3 py-2"
                  >
                    <span className="block text-sm font-medium">{t(item.labelKey)}</span>
                    <span className="block text-xs text-muted-foreground">{t(item.descKey)}</span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ),
      )}
    </>
  );
}
