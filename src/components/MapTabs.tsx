import StaleDataNotice from "@/components/StaleDataNotice";
import { Link } from "@tanstack/react-router";
import { mapLinksFor } from "@/components/layout/nav-config";
import type { CountryCode } from "@/lib/countries";
import { useT } from "@/i18n";

/** Spoločný prepínač medzi mapami — rovnaké ovládanie na každej mapovej stránke. */
export default function MapTabs({ country = "SK" }: { country?: CountryCode } = {}) {
  const t = useT();
  const links = mapLinksFor(country);
  return (
    <>
    <nav
      aria-label={t("common.maps")}
      className={`mb-5 grid ${links.length === 4 ? "grid-cols-4" : "grid-cols-5"} gap-1.5 rounded-xl border border-primary/25 bg-card/80 p-1.5 shadow-elegant backdrop-blur sm:flex sm:flex-wrap`}
    >
      {links.map(({ to, labelKey, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2.5 text-[11px] font-semibold leading-tight text-muted-foreground transition-all hover:bg-accent hover:text-foreground sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm"
          activeProps={{ className: "bg-primary text-primary-foreground shadow-glow hover:bg-primary" }}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{t(labelKey)}</span>
        </Link>
      ))}
    </nav>
      {country === "SK" ? <StaleDataNotice /> : null}
    </>
  );
}
