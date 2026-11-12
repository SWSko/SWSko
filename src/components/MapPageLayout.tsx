import { ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense, type ReactNode } from "react";
import { Loader2, type LucideIcon } from "lucide-react";
import MapTabs from "@/components/MapTabs";
import ShareButtons from "@/components/ShareButtons";
import { cn } from "@/lib/utils";

export function MapLoadingFallback() {
  return (
    <div role="status" aria-label="Načítavanie mapy" className="flex aspect-[2/1] min-h-48 w-full items-center justify-center rounded-xl border border-border bg-card/40">
      <Loader2 className="h-8 w-8 animate-spin text-primary motion-reduce:animate-none" />
    </div>
  );
}

type MapPageLayoutProps = {
  title: string;
  description: ReactNode;
  icon: LucideIcon;
  tone?: "radar" | "wind" | "precip";
  controls?: ReactNode;
  details?: ReactNode;
  children: ReactNode;
};

export default function MapPageLayout({ title, description, icon: Icon, tone = "wind", controls, details, children }: MapPageLayoutProps) {
  const location = useLocation();
  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <MapTabs />
      <header className="mb-6 flex items-start gap-3">
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", {
          "bg-gradient-primary text-primary-foreground shadow-glow": tone === "radar",
          "bg-primary/15 text-primary": tone === "wind",
          "bg-map-precip/15 text-map-precip": tone === "precip",
        })}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold sm:text-3xl">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </header>
      {controls ? <div className="mb-4 flex min-w-0 flex-wrap items-center gap-2">{controls}</div> : null}
      <ClientOnly fallback={<MapLoadingFallback />}>
        <Suspense fallback={<MapLoadingFallback />}>{children}</Suspense>
      </ClientOnly>
      <div className="mt-4 space-y-2 text-xs text-muted-foreground">{details}</div>
      <ShareButtons url={`https://swsko.sk${location.pathname}`} title={`${title} — Severe Weather Slovakia`} variant="compact" className="mt-4 justify-start" />
    </div>
  );
}