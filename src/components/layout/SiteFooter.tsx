import { Link } from "@tanstack/react-router";
import logoAsset from "@/assets/logo.png.asset.json";
import { CookieBanner } from "@/components/CookieBanner";
import { MAP_LINKS } from "./nav-config";

export default function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-border/60 bg-card/40">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-5">
        <div>
          <div className="flex items-center gap-2">
            <img src={logoAsset.url} alt="Severe Weather Slovakia" className="h-8 w-auto" />
            <span className="text-sm font-bold">Severe Weather Slovakia</span>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Komunitná sieť pre radar, predpovede a hlásenia počasia zo Slovenska.
          </p>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            Mapy
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            {MAP_LINKS.map((m) => (
              <li key={m.to}>
                <Link to={m.to} className="hover:text-foreground">
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            Sekcie
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>
              <Link to="/pocasie" className="hover:text-foreground">
                Aktuálne teploty
              </Link>
            </li>
            <li>
              <Link to="/predpovede" className="hover:text-foreground">
                Predpovede
              </Link>
            </li>
            <li>
              <Link to="/obloha" className="hover:text-foreground">
                Astronómia
              </Link>
            </li>
            <li>
              <Link to="/aktuality" className="hover:text-foreground">
                Aktuality
              </Link>
            </li>
            <li>
              <Link to="/encyklopedia" className="hover:text-foreground">
                SWSkopédia
              </Link>
            </li>
            <li>
              <Link to="/diskusia" className="hover:text-foreground">
                Diskusia
              </Link>
            </li>
            <li>
              <Link to="/chat" className="hover:text-foreground">
                Živý chat
              </Link>
            </li>
            <li>
              <Link to="/navod" className="hover:text-foreground">
                Návod na použitie
              </Link>
            </li>
            <li>
              <Link to="/deti" className="hover:text-foreground">
                Počasie pre deti
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            Právne
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>
              <Link to="/podmienky" className="hover:text-foreground">
                Podmienky používania
              </Link>
            </li>
            <li>
              <Link to="/gdpr" className="hover:text-foreground">
                Ochrana súkromia (GDPR)
              </Link>
            </li>
            <li>
              <Link to="/cookies" className="hover:text-foreground">
                Cookies
              </Link>
            </li>
            <li>
              <Link to="/kontakt" className="hover:text-foreground">
                Kontakt
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-foreground">
            Kontakt
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>info@swsko.sk</li>
            <li>Slovensko</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/60">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-[11px] text-muted-foreground sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Severe Weather Slovakia</p>
          <p>Všetky práva vyhradené.</p>
        </div>
      </div>
      <CookieBanner />
    </footer>
  );
}