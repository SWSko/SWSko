import { Link } from "@tanstack/react-router";
import { Layers, MapPin, Radar } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/** Prepínač stránok zrážok: radar, stanice a analýza za 24 hodín. */
export default function PrecipViewNav({ active }: { active: "radar" | "stations" | "total" }) {
  const t = useT();
  const cls = (on: boolean) =>
    cn(
      buttonVariants({ variant: "ghost" }),
      on ? "bg-map-precip/15 text-map-precip-selected" : "text-muted-foreground",
    );
  return (
    <nav
      aria-label={t("map.page.precip.title")}
      className="flex max-w-full flex-wrap gap-1 rounded-xl border border-border/70 bg-card/60 p-1"
    >
      <Link
        to="/zrazky"
        className={cls(active === "radar")}
        aria-current={active === "radar" ? "page" : undefined}
      >
        <Radar /> {t("map.precip.view.radar")}
      </Link>
      <Link
        to="/zrazky"
        search={{ zobrazit: "stanice" }}
        className={cls(active === "stations")}
        aria-current={active === "stations" ? "page" : undefined}
      >
        <MapPin /> {t("map.precip.view.stations")}
      </Link>
      <Link
        to="/zrazky/analyza-24h"
        className={cls(active === "total")}
        aria-current={active === "total" ? "page" : undefined}
      >
        <Layers /> {t("map.precip.view.total")}
      </Link>
    </nav>
  );
}
