import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, LogOut, UserCircle2, Search, ShieldCheck } from "lucide-react";
import logoAsset from "@/assets/logo.png.asset.json";
import { supabase } from "@/integrations/supabase/client";
import { NotificationBell } from "@/components/NotificationBell";
import { ForceRefreshButton } from "@/components/UpdateChecker";
import { useIsStaff } from "@/hooks/useIsStaff";
import ThemeToggle from "@/components/ThemeToggle";

import MobileNav from "./MobileNav";
import MapBar from "./MapBar";
import LanguageSwitcher from "./LanguageSwitcher";
import CountrySwitcher from "./CountrySwitcher";
import { useT } from "@/i18n";

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const t = useT();
  const router = useRouter();
  const { isStaff } = useIsStaff();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const onMapPage =
    MAP_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    pathname.startsWith("/cz") ||
    pathname.startsWith("/at") ||
    pathname.startsWith("/pl") ||
    pathname.startsWith("/hu") ||
    pathname.startsWith("/sk-a-okolie") ||
    pathname.startsWith("/radar-europa");


  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setEmail(data.session?.user?.email ?? null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user?.email ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    setOpen(false);
    router.navigate({ to: "/", replace: true });
  }

  return (
    <header className="sticky top-0 z-[2000] border-b border-border/60 bg-background">
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            aria-label={t("common.menu")}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-2.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <Menu className="h-5 w-5" />
            <span className="hidden sm:inline">{t("common.menu")}</span>
          </button>
          <Link to="/" className="group flex min-w-0 shrink-0 items-center gap-2">
            <img
              src={logoAsset.url}
              alt="Severe Weather Slovakia"
              className="h-12 w-auto shrink-0"
            />
            <span className="hidden truncate whitespace-nowrap text-sm font-bold tracking-tight md:inline">
              Severe Weather Slovakia
            </span>
          </Link>
          <CountrySwitcher />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1">
          <div className="hidden shrink-0 items-center gap-1 sm:flex">
            <Link
              to="/hladanie"
              search={{ q: "" }}
              aria-label={t("common.search")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
            >
              <Search className="h-4 w-4" />
            </Link>
            <NotificationBell />
            <ThemeToggle />
            <LanguageSwitcher />
            <ForceRefreshButton />
            {email ? (
              <>
                {isStaff && (
                  <Link
                    to="/admin"
                    title={t("common.admin")}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium text-primary transition-colors hover:bg-accent/40 2xl:text-sm"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span className="hidden xl:inline">{t("common.admin")}</span>
                  </Link>
                )}
                <Link
                  to="/profil"
                  title={t("common.profile")}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground 2xl:text-sm"
                >
                  <UserCircle2 className="h-4 w-4" />
                  <span className="hidden xl:inline">{t("common.profile")}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title={t("common.signOut")}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground 2xl:text-sm"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden xl:inline">{t("common.signOut")}</span>
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center whitespace-nowrap rounded-md bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground shadow-glow transition-colors hover:bg-primary/90 xl:text-sm"
              >
                {t("common.signIn")}
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1 sm:hidden">
            <Link
              to="/hladanie"
              search={{ q: "" }}
              aria-label={t("common.search")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <Search className="h-4 w-4" />
            </Link>
            <NotificationBell />
            <ThemeToggle />
            <LanguageSwitcher />
            <ForceRefreshButton />
          </div>
        </div>
      </div>


      {!onMapPage && <MapBar />}

      {open && (
        <>
          <button
            type="button"
            aria-label={t("common.menu")}
            onClick={() => setOpen(false)}
            className="fixed inset-0 top-16 z-[1990] hidden bg-background/60 backdrop-blur-sm sm:block"
          />
          <nav className="fixed inset-x-0 bottom-0 top-16 z-[2000] overflow-y-auto border-t border-border/60 bg-background sm:inset-x-auto sm:left-0 sm:w-[340px] sm:border-r sm:border-t-0 sm:shadow-2xl">
            <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col gap-1 bg-background px-4 py-3">
              <Link to="/" onClick={() => setOpen(false)} className="flex items-center gap-2 py-2">
              <img src={logoAsset.url} alt="Severe Weather Slovakia" className="h-12 w-auto shrink-0" />
              <span className="text-sm font-bold tracking-tight">Severe Weather Slovakia</span>
            </Link>
            <MobileNav onNavigate={() => setOpen(false)} pathname={pathname} />
            {email ? (
              <>
                {isStaff && (
                  <Link
                    to="/admin"
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2 text-sm font-medium text-primary"
                  >
                    {t("common.admin")}
                  </Link>
                )}
                <Link
                  to="/profil"
                  onClick={() => setOpen(false)}
                  className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  {t("common.profile")}
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  {t("common.signOut")}
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                onClick={() => setOpen(false)}
                className="rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
              >
                {t("common.signIn")}
              </Link>
            )}
            </div>
          </nav>
        </>
      )}
    </header>
  );
}