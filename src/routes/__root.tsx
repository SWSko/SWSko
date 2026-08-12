import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Menu, LogOut, UserCircle2, Search, ChevronDown, BookOpen, ShieldCheck } from "lucide-react";
import logoAsset from "@/assets/logo.png.asset.json";
import { Toaster } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { NotificationBell } from "@/components/NotificationBell";
import { CookieBanner } from "@/components/CookieBanner";
import { UpdateChecker, WhatsNewDialog, ForceRefreshButton } from "@/components/UpdateChecker";
import { useIsStaff } from "@/hooks/useIsStaff";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Severe Weather Slovakia — počasie, výstrahy a radar" },
      {
        name: "description",
        content:
          "Aktuálne výstrahy pred búrkami, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      { name: "author", content: "Severe Weather Slovakia" },
      { property: "og:site_name", content: "Severe Weather Slovakia" },
      { property: "og:title", content: "Severe Weather Slovakia — počasie, výstrahy a radar" },
      {
        property: "og:description",
        content:
          "Aktuálne výstrahy pred búrkami, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#0b1220" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "SWS" },
      { name: "twitter:title", content: "Severe Weather Slovakia — počasie, výstrahy a radar" },
      {
        name: "twitter:description",
        content:
          "Aktuálne výstrahy pred búrkami, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/0785e6b7-2ea1-4243-b48d-21d310aeeb62/id-preview-d77fd428--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app-1784748073544.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/0785e6b7-2ea1-4243-b48d-21d310aeeb62/id-preview-d77fd428--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app-1784748073544.png",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        as: "style",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Severe Weather Slovakia",
          alternateName: "SWS",
          url: "https://swsko.sk",
          inLanguage: "sk-SK",
          publisher: {
            "@type": "Organization",
            name: "Severe Weather Slovakia",
            url: "https://swsko.sk",
          },
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <SiteHeader />
        <main className="flex-1">
          <Outlet />
        </main>
        <SiteFooter />
      </div>
      <Toaster richColors position="top-right" />
      <UpdateChecker />
      <WhatsNewDialog />
    </QueryClientProvider>
  );
}

type NavItem = { to: string; label: string; desc: string };
type NavEntry =
  | { kind: "link"; to: string; label: string; activeOn?: string[]; highlight?: boolean }
  | { kind: "group"; label: string; items: NavItem[] };

const MAP_PATHS = ["/zrazky", "/blesky", "/vietor", "/hlasenia"];

const NAV: NavEntry[] = [
  { kind: "link", to: "/", label: "Domov" },
  {
    kind: "group",
    label: "Počasie",
    items: [
      { to: "/pocasie", label: "Aktuálne teploty", desc: "Merania staníc a historické záznamy" },
      { to: "/predpovede", label: "Predpovede", desc: "Aktuálna predpoveď od našich autorov" },
    ],
  },
  { kind: "link", to: "/radar", label: "Radar" },
  {
    kind: "link",
    to: "/zrazky",
    label: "Mapy",
    activeOn: MAP_PATHS,
    highlight: true,
  },
  { kind: "link", to: "/obloha", label: "Astronómia" },
  { kind: "link", to: "/aktuality", label: "Aktuality" },
  {
    kind: "group",
    label: "Komunita",
    items: [
      { to: "/encyklopedia", label: "SWSkopédia", desc: "Encyklopédia poveternostných javov" },
      { to: "/diskusia", label: "Diskusia", desc: "Fórum používateľov" },
    ],
  },
];


const linkClass =
  "whitespace-nowrap rounded-md px-2.5 py-2 text-sm font-medium transition-colors hover:bg-accent/40";

function isLinkActive(entry: Extract<NavEntry, { kind: "link" }>, pathname: string) {
  if (entry.to === "/") return pathname === "/";
  return pathname.startsWith(entry.to) || entry.activeOn?.some((p) => pathname.startsWith(p));
}

function DesktopNav({ pathname }: { pathname: string }) {
  return (
    <>
      {NAV.map((entry) =>
        entry.kind === "link" ? (
          <Link
            key={entry.to}
            to={entry.to}
            className={`${linkClass} ${
              isLinkActive(entry, pathname)
                ? "bg-accent/60 text-primary"
                : entry.highlight
                  ? "text-primary hover:bg-primary/15"
                  : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {entry.label}
          </Link>
        ) : (
          <DropdownMenu key={entry.label}>
            <DropdownMenuTrigger
              className={`${linkClass} inline-flex items-center gap-1 outline-none ${
                entry.items.some((i) => pathname.startsWith(i.to))
                  ? "bg-accent/60 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {entry.label}
              <ChevronDown className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="z-[2100] w-72 border-border/60 bg-card/95 backdrop-blur"
            >
              {entry.items.map((item) => (
                <DropdownMenuItem key={item.to} asChild className="cursor-pointer">
                  <Link to={item.to} className="flex flex-col items-start gap-0.5 py-2">
                    <span className="text-sm font-medium text-foreground">{item.label}</span>
                    <span className="text-xs text-muted-foreground">{item.desc}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      )}
    </>
  );
}


function MobileNav({ onNavigate, pathname }: { onNavigate: () => void; pathname: string }) {
  const [openGroup, setOpenGroup] = useState<string | null>(
    () =>
      NAV.find(
        (e) => e.kind === "group" && e.items.some((i) => pathname.startsWith(i.to)),
      )?.label ?? null,
  );
  return (
    <>
      {NAV.map((entry) =>
        entry.kind === "link" ? (
          <Link
            key={entry.to}
            to={entry.to}
            onClick={onNavigate}
            className={`block rounded-md px-3 py-2 text-sm font-medium ${
              isLinkActive(entry, pathname)
                ? "bg-accent/60 text-primary"
                : entry.highlight
                  ? "text-primary hover:bg-primary/15"
                  : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {entry.label}
          </Link>
        ) : (
          <div key={entry.label}>
            <button
              type="button"
              aria-expanded={openGroup === entry.label}
              onClick={() => setOpenGroup((g) => (g === entry.label ? null : entry.label))}
              className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                entry.items.some((i) => pathname.startsWith(i.to))
                  ? "bg-accent/60 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {entry.label}
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  openGroup === entry.label ? "rotate-180" : ""
                }`}
              />
            </button>
            {openGroup === entry.label ? (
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
                    <span className="block text-sm font-medium">{item.label}</span>
                    <span className="block text-xs text-muted-foreground">{item.desc}</span>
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


function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const router = useRouter();
  const { isStaff } = useIsStaff();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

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
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between px-4 sm:px-6">
        <Link to="/" className="group flex shrink-0 items-center gap-2">
          <img
            src={logoAsset.url}
            alt="Severe Weather Slovakia"
            className="h-9 w-auto shrink-0"
          />
          <span className="whitespace-nowrap text-sm font-bold tracking-tight">
            Severe Weather Slovakia
          </span>
        </Link>

        <nav className="hidden min-w-0 flex-1 flex-nowrap items-center justify-end gap-0.5 lg:flex">
          <DesktopNav pathname={pathname} />
          {email ? (
            <div className="ml-1 flex shrink-0 items-center gap-1">
              <Link
                to="/hladanie"
                search={{ q: "" }}
                aria-label="Vyhľadávanie"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
              >
                <Search className="h-4 w-4" />
              </Link>
              <NotificationBell />
              <ForceRefreshButton />
              {isStaff && (
                <Link
                  to="/admin"
                  title="Admin"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium text-primary transition-colors hover:bg-accent/40 2xl:text-sm"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span className="hidden xl:inline">Admin</span>
                </Link>
              )}
              <Link
                to="/profil"
                title="Profil"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground 2xl:text-sm"
              >
                <UserCircle2 className="h-4 w-4" />
                <span className="hidden xl:inline">Profil</span>
              </Link>
              <Link
                to="/navod"
                title="Návod"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground 2xl:text-sm"
              >
                <BookOpen className="h-4 w-4" />
                <span className="hidden xl:inline">Návod</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                title="Odhlásiť"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground 2xl:text-sm"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden xl:inline">Odhlásiť</span>
              </button>
            </div>
          ) : (
            <div className="ml-1 flex shrink-0 items-center gap-1">
              <Link
                to="/hladanie"
                search={{ q: "" }}
                aria-label="Vyhľadávanie"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
              >
                <Search className="h-4 w-4" />
              </Link>
              <NotificationBell />
              <ForceRefreshButton />
              <Link
                to="/auth"
                className="inline-flex items-center whitespace-nowrap rounded-md bg-primary px-3 py-2 text-[13px] font-semibold text-primary-foreground shadow-glow transition-colors hover:bg-primary/90 xl:text-sm"
              >
                Prihlásiť sa
              </Link>
            </div>
          )}
        </nav>

        <div className="flex items-center gap-1 lg:hidden">
          <Link
            to="/hladanie"
            search={{ q: "" }}
            aria-label="Vyhľadávanie"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
          >
            <Search className="h-4 w-4" />
          </Link>
          <NotificationBell />
          <ForceRefreshButton />
          <button
            type="button"
            aria-label="Menu"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {open && (
        <nav className="fixed inset-x-0 bottom-0 top-16 z-[2000] overflow-y-auto border-t border-border/60 bg-background lg:hidden">
          <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col gap-1 bg-background px-4 py-3">
            <MobileNav onNavigate={() => setOpen(false)} pathname={pathname} />
            {email ? (
              <>
                {isStaff && (
                  <Link
                    to="/admin"
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2 text-sm font-medium text-primary"
                  >
                    Admin
                  </Link>
                )}
                <Link
                  to="/profil"
                  onClick={() => setOpen(false)}
                  className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  Profil
                </Link>
                <Link
                  to="/navod"
                  onClick={() => setOpen(false)}
                  className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  Návod
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  Odhlásiť
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                onClick={() => setOpen(false)}
                className="rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
              >
                Prihlásiť sa
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-border/60 bg-card/40">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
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
            Sekcie
          </h4>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li>
              <Link to="/predpovede" className="hover:text-foreground">
                Predpovede
              </Link>
            </li>
            <li>
              <Link to="/radar" className="hover:text-foreground">
                Radar
              </Link>
            </li>
            <li>
              <Link to="/blesky" className="hover:text-foreground">
                Blesky
              </Link>
            </li>
            <li>
              <Link to="/zrazky" className="hover:text-foreground">
                Zrážky
              </Link>
            </li>
            <li>
              <Link to="/vietor" className="hover:text-foreground">
                Vietor
              </Link>
            </li>
            <li>
              <Link to="/hlasenia" className="hover:text-foreground">
                Hlásenia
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
              <Link to="/navod" className="hover:text-foreground">
                Návod na použitie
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
