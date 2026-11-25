import { Link } from "@tanstack/react-router";
import { CookieBanner } from "@/components/CookieBanner";
import { MAP_LINKS } from "./nav-config";
import { useT } from "@/i18n";

export default function SiteFooter() {
  const t = useT();

  return (
    <footer className="mt-12 border-t border-border/60 bg-card/40">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-5">
        <div>
          <div className="flex items-center gap-2">
            <img src="/icons/logo-header.webp" width={48} height={48} alt="Severe Weather Slovakia" className="h-8 w-auto" />
            <span className="text-sm font-bold">Severe Weather Slovakia</span>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{t("footer.tagline")}</p>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            {t("common.maps")}
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            {MAP_LINKS.map((m) => (
              <li key={m.to}>
                <Link to={m.to} className="hover:text-foreground">
                  {t(m.labelKey)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            {t("common.sections")}
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>
              <Link to="/pocasie" className="hover:text-foreground">
                {t("nav.temps")}
              </Link>
            </li>
            <li>
              <Link to="/snehova-pokryvka" search={{ nahlasit: undefined }} className="hover:text-foreground">
                {t("nav.snow")}
              </Link>
            </li>
            <li>
              <Link to="/predpovede" className="hover:text-foreground">
                {t("nav.forecasts")}
              </Link>
            </li>
            <li>
              <Link to="/obloha" className="hover:text-foreground">
                {t("nav.astronomy")}
              </Link>
            </li>
            <li>
              <Link to="/aktuality" className="hover:text-foreground">
                {t("nav.news")}
              </Link>
            </li>
            <li>
              <Link to="/encyklopedia" className="hover:text-foreground">
                {t("nav.encyclopedia")}
              </Link>
            </li>
            <li>
              <Link to="/diskusia" className="hover:text-foreground">
                {t("nav.forum")}
              </Link>
            </li>
            <li>
              <Link to="/navod" className="hover:text-foreground">
                {t("footer.guideFull")}
              </Link>
            </li>
            <li>
              <Link to="/deti" className="hover:text-foreground">
                {t("footer.kidsFull")}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            {t("common.legal")}
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>
              <Link to="/podmienky" className="hover:text-foreground">
                {t("footer.terms")}
              </Link>
            </li>
            <li>
              <Link to="/gdpr" className="hover:text-foreground">
                {t("footer.gdpr")}
              </Link>
            </li>
            <li>
              <Link to="/cookies" className="hover:text-foreground">
                {t("footer.cookies")}
              </Link>
            </li>
            <li>
              <Link to="/kontakt" className="hover:text-foreground">
                {t("common.contact")}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            {t("common.contact")}
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>info@swsko.sk</li>
            <li>{t("footer.country")}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/60">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-[11px] text-muted-foreground sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Severe Weather Slovakia</p>
          <p>{t("footer.rights")}</p>
        </div>
      </div>
      <CookieBanner />
    </footer>
  );
}
