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
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { ogImageMeta } from "@/lib/og-image";
import { Toaster } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { UpdateChecker } from "@/components/UpdateChecker";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import StormSky from "@/components/layout/StormSky";
import ReportFab from "@/components/layout/ReportFab";
import { LanguageProvider } from "@/i18n";
import { useDailyVisit } from "@/hooks/useDailyVisit";
import PushPrompt from "@/components/PushPrompt";
import InstallPrompt from "@/components/InstallPrompt";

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

function ErrorComponent({ error, reset }: import("@tanstack/react-router").ErrorComponentProps) {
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
  head: ({ matches }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Severe Weather Slovakia — počasie, upozornenia a radar" },
      {
        name: "description",
        content:
          "Aktuálne upozornenia na búrky, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      { name: "author", content: "Severe Weather Slovakia" },
      { property: "og:site_name", content: "Severe Weather Slovakia" },
      { property: "og:title", content: "Severe Weather Slovakia — počasie, upozornenia a radar" },
      {
        property: "og:description",
        content:
          "Aktuálne upozornenia na búrky, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#0b1528" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "SWS" },
      { name: "twitter:title", content: "Severe Weather Slovakia — počasie, upozornenia a radar" },
      {
        name: "twitter:description",
        content:
          "Aktuálne upozornenia na búrky, radar zrážok, predpoveď a komunitné hlásenia počasia zo Slovenska.",
      },
      // náhľad pre zdieľanie podľa sekcie (vlastný obrázok článku ho prepíše)
      ...ogImageMeta(matches[matches.length - 1]?.pathname ?? "/"),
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
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    ],
    scripts: [
      {
        // písmo Inter načítame bez blokovania vykreslenia (dovtedy „Inter Fallback“)
        children:
          "(function(){var l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap';document.head.appendChild(l);})();",
      },
      {
        // bez voľby platí Polárna žiara (DEFAULT_SKIN); vložený widget sa riadi zariadením
        children:
          "(function(){try{var s=localStorage.getItem('sws-theme')||(location.pathname.indexOf('/widget/')===0?'system':'');var d=s==='dark'||!s||(s==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';var k=localStorage.getItem('sws-skin')||(s?'':'aurora');if(k==='neon'||k==='aurora')r.dataset.skin=k;}catch(e){document.documentElement.classList.add('dark');document.documentElement.dataset.skin='aurora';}})();",
      },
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
    <html lang="sk-SK" suppressHydrationWarning>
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
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const bare = pathname.startsWith("/widget/");

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  useDailyVisit();

  if (bare) {
    return (
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <div className="bg-background text-foreground">
            <Outlet />
          </div>
          <Toaster richColors position="top-right" />
        </LanguageProvider>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <div className="sws-app relative flex min-h-screen flex-col bg-background text-foreground">
          <StormSky />
          <SiteHeader />
          <main className="flex-1">
            <Outlet />
          </main>
          <SiteFooter />
          <ReportFab />
        </div>
        <Toaster richColors position="top-right" />
        <UpdateChecker />
        <PushPrompt />
        <InstallPrompt />
      </LanguageProvider>
    </QueryClientProvider>
  );
}
