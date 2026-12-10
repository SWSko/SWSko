import { Link } from "@tanstack/react-router";
import { CookieBanner } from "@/components/CookieBanner";
import { Facebook, Instagram } from "lucide-react";
import { useT } from "@/i18n";

const SOCIAL = [
  { href: "https://www.facebook.com/severeweatherslovakia", label: "Facebook", Icon: Facebook },
  {
    href: "https://www.instagram.com/severe_weather_slovakia/",
    label: "Instagram",
    Icon: Instagram,
  },
];

export default function SiteFooter() {
  const t = useT();

  return (
    <footer className="mt-12 border-t border-border/60 bg-card/40">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:px-6 sm:grid-cols-3">
        <div>
          <div className="flex items-center gap-2">
            <img
              src="/icons/logo-header.webp"
              width={48}
              height={48}
              alt="Severe Weather Slovakia"
              className="h-8 w-auto"
            />
            <span className="text-sm font-bold">Severe Weather Slovakia</span>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{t("footer.tagline")}</p>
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
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            {t("common.contact")}
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>
              <a href="mailto:info@swsko.sk" className="hover:text-foreground">
                info@swsko.sk
              </a>
            </li>
            <li>
              <Link to="/kontakt" className="hover:text-foreground">
                {t("common.contact")}
              </Link>
            </li>
            <li>
              <Link to="/media" className="hover:text-foreground">
                Médiá
              </Link>
            </li>
            <li>
              <Link to="/partneri" className="hover:text-foreground">
                Partneri
              </Link>
            </li>
            <li>
              <Link to="/nahlasit-chybu" className="hover:text-foreground">
                {t("nav.bottom.bug")}
              </Link>
            </li>
          </ul>
          <div className="mt-3 flex gap-2">
            {SOCIAL.map(({ href, label, Icon }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border/70 text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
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
