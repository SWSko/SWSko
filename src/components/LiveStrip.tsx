import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import {
  ZapIcon,
  WindIcon,
  ThermometerSunIcon,
  ThermometerSnowflakeIcon,
  CloudRainIcon,
  CloudFogIcon,
  type LucideIcon,
} from "lucide-react";
import { useT, type TranslationKey } from "@/i18n";
import { useHomeCountry } from "@/hooks/useHomeCountry";
import { getLiveStrip, type LiveStripItem } from "@/lib/live-strip.functions";

const ICONS: Record<LiveStripItem["kind"], LucideIcon> = {
  strikes: ZapIcon,
  gust: WindIcon,
  warmest: ThermometerSunIcon,
  coldest: ThermometerSnowflakeIcon,
  precip: CloudRainIcon,
  fog: CloudFogIcon,
};

const LABEL_KEYS: Record<LiveStripItem["kind"], TranslationKey> = {
  strikes: "liveStrip.strikes",
  gust: "liveStrip.gust",
  warmest: "liveStrip.warmest",
  coldest: "liveStrip.coldest",
  precip: "liveStrip.precip",
  fog: "liveStrip.fog",
};

const PATHS: Record<LiveStripItem["kind"], string> = {
  strikes: "/blesky",
  gust: "/vietor",
  warmest: "/pocasie",
  coldest: "/pocasie",
  precip: "/zrazky",
  fog: "/mapa",
};

function countryPath(country: string, path: string): string {
  return country === "SK" ? path : `/${country.toLowerCase()}${path}`;
}

/** Vodorovný živý pás „čo sa deje práve teraz" na úvodnej stránke. */
export default function LiveStrip() {
  const t = useT();
  const [country] = useHomeCountry();
  const fetchStrip = useServerFn(getLiveStrip);

  const { data, isLoading } = useQuery({
    queryKey: ["live-strip", country],
    queryFn: () => fetchStrip({ data: { country } }),
    refetchInterval: 2 * 60_000,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className="border-b border-border/40 bg-card/30">
        <div className="mx-auto flex w-full max-w-7xl gap-2 overflow-hidden px-4 py-2 sm:px-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-7 w-40 shrink-0 animate-pulse rounded-full bg-accent/40" />
          ))}
        </div>
      </div>
    );
  }

  const items = data?.items ?? [];

  const stripItems = (keyPrefix: string) =>
    items.map((item) => {
      const Icon = ICONS[item.kind];
      return (
        <Link
          key={`${keyPrefix}-${item.kind}`}
          to={countryPath(country, PATHS[item.kind])}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs text-foreground backdrop-blur transition-colors hover:bg-accent"
        >
          <Icon className="h-3.5 w-3.5 text-primary" />
          <span className="text-muted-foreground">{t(LABEL_KEYS[item.kind])}</span>
          <span className="font-semibold">
            {item.value}
            {item.name ? ` · ${item.name}` : ""}
          </span>
        </Link>
      );
    });

  return (
    <div className="border-b border-border/40 bg-card/30">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-2 sm:px-6">
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
          {t("liveStrip.title")}
        </span>
        {items.length === 0 ? (
          <span className="shrink-0 rounded-full border border-border/60 bg-card/60 px-3 py-1 text-xs text-muted-foreground">
            {t("liveStrip.calm")}
          </span>
        ) : (
          <div className="sws-marquee min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_24px,black_calc(100%-24px),transparent)]">
            <div className="sws-marquee-track flex w-max items-center gap-2 pr-2">
              {stripItems("a")}
              {stripItems("b")}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
