import { ClientOnly, useLocation } from "@tanstack/react-router";
import { Suspense, type ReactNode } from "react";
import { Loader2, type LucideIcon } from "lucide-react";
import MapTabs from "@/components/MapTabs";
import ShareButtons from "@/components/ShareButtons";
import { cn } from "@/lib/utils";
import MobileCollapse from "@/components/MobileCollapse";

export function MapLoadingFallback() {
  return (
    <div
      role="status"
      aria-label="Načítavanie mapy"
      className="flex aspect-[2/1] min-h-48 w-full items-center justify-center rounded-xl border border-border bg-card/40"
    >
      <Loader2 className="h-8 w-8 animate-spin text-primary motion-reduce:animate-none" />
    </div>
  );
}

type MapPageLayoutProps = {
  title: string;
  description: ReactNode;
  icon: LucideIcon;
  tone?: "radar" | "wind" | "precip" | "lightning";
  /** tlačidlá vpravo v hlavičke (napr. Obnoviť) */
  actions?: ReactNode;
  controls?: ReactNode;
  /** stiahnutie obrázka: na PC nad mapou, na mobile pod mapou */
  exports?: ReactNode;
  details?: ReactNode;
  children: ReactNode;
  /** obsah pod mapou pred poznámkami (zoznamy, tabuľky) */
  after?: ReactNode;
  /** širší obsah (napr. družica) */
  wide?: boolean;
  /** vlastný názov pre zdieľanie */
  shareTitle?: string;
  /** mapa sa už sama vykresľuje len na klientovi */
  raw?: boolean;
  /** mapa stojí na meraniach staníc – ukáže, z kedy sú */
  stationData?: boolean;
};

export default function MapPageLayout({
  title,
  description,
  icon: Icon,
  tone = "wind",
  actions,
  controls,
  exports,
  details,
  children,
  after,
  wide,
  shareTitle,
  raw,
  stationData,
}: MapPageLayoutProps) {
  const location = useLocation();
  return (
    <div
      className={cn(
        "mx-auto w-full min-w-0 px-4 py-10 sm:px-6 sm:py-14",
        wide ? "max-w-6xl" : "max-w-5xl",
      )}
    >
      <MapTabs showAge={stationData} />
      <header className="mb-6 flex items-start gap-3">
        <span
          className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", {
            "bg-gradient-primary text-primary-foreground shadow-glow": tone === "radar",
            "bg-primary/15 text-primary": tone === "wind",
            "bg-map-precip/15 text-map-precip": tone === "precip",
            "bg-yellow-400/15 text-yellow-400": tone === "lightning",
          })}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold sm:text-3xl">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {actions ? (
          <div className="ml-auto flex shrink-0 flex-col items-end gap-1">{actions}</div>
        ) : null}
      </header>
      {controls ? (
        <div className="mb-4 flex min-w-0 flex-wrap items-center gap-2">{controls}</div>
      ) : null}
      {exports ? (
        <div className="mb-4 hidden min-w-0 flex-wrap items-center gap-2 sm:flex">{exports}</div>
      ) : null}
      {raw ? (
        children
      ) : (
        <ClientOnly fallback={<MapLoadingFallback />}>
          <Suspense fallback={<MapLoadingFallback />}>{children}</Suspense>
        </ClientOnly>
      )}
      {exports ? (
        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2 sm:hidden">{exports}</div>
      ) : null}
      {after}
      {details ? (
        <MobileCollapse className="mt-4">
          <div className="space-y-2 text-xs text-muted-foreground">{details}</div>
        </MobileCollapse>
      ) : null}
      <ShareButtons
        url={`https://swsko.sk${location.pathname}`}
        title={`${shareTitle ?? title} — Severe Weather Slovakia`}
        variant="compact"
        className="mt-4 justify-start"
      />
    </div>
  );
}
