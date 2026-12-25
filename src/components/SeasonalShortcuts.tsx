import { Link } from "@tanstack/react-router";
import {
  CloudLightning,
  CloudSnow,
  Radar,
  Snowflake,
  ThermometerSnowflake,
  Zap,
  type LucideIcon,
} from "lucide-react";

type Tile = {
  to: string;
  search?: Record<string, string>;
  title: string;
  text: string;
  icon: LucideIcon;
};

/** Zima = november – marec, leto = máj – september; v apríli a októbri sa nič nezobrazuje. */
export function seasonOf(date: Date): "winter" | "summer" | null {
  const month = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bratislava", month: "numeric" }).format(
      date,
    ),
  );
  if (month >= 11 || month <= 3) return "winter";
  if (month >= 5 && month <= 9) return "summer";
  return null;
}

const TILES: Record<"winter" | "summer", { title: string; tiles: Tile[] }> = {
  winter: {
    title: "Zima na Slovensku",
    tiles: [
      {
        to: "/hlasenia",
        search: { zobrazit: "sneh" },
        title: "Snehová pokrývka",
        text: "Koľko snehu je kde napadnuté – mapa hlásení od ľudí.",
        icon: Snowflake,
      },
      {
        to: "/pocasie",
        title: "Mráz a teploty",
        text: "Aktuálna teplota vzduchu z meteostaníc a najchladnejšie miesta.",
        icon: ThermometerSnowflake,
      },
      {
        to: "/hlasenia",
        title: "Poľadovica a sneženie",
        text: "Hlásenia z ciest a okolia – nahlás, čo vidíš.",
        icon: CloudSnow,
      },
    ],
  },
  summer: {
    title: "Búrková sezóna",
    tiles: [
      {
        to: "/radar",
        title: "Radar zrážok",
        text: "Kde práve prší a kam sa búrky posúvajú.",
        icon: Radar,
      },
      { to: "/blesky", title: "Blesky", text: "Údery bleskov v reálnom čase.", icon: Zap },
      {
        to: "/hlasenia",
        title: "Hlásenia búrok",
        text: "Krupobitie, silný vietor a prívalový dážď od ľudí z okolia.",
        icon: CloudLightning,
      },
    ],
  },
};

/** Odkazy na to, čo ľudí v danom ročnom období zaujíma najviac (sneh v zime, búrky v lete). */
export default function SeasonalShortcuts({ now = new Date() }: { now?: Date }) {
  const season = seasonOf(now);
  if (!season) return null;
  const { title, tiles } = TILES[season];
  return (
    <section className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6" aria-labelledby="season-title">
      <h2
        id="season-title"
        className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
      >
        {title}
      </h2>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map((tile) => (
          <Link
            key={tile.title}
            to={tile.to}
            search={tile.search as never}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card/60 p-2.5 text-center sm:flex-row sm:items-start sm:gap-3 sm:p-3 sm:text-left transition-colors hover:bg-accent"
          >
            <tile.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <span>
              <span className="block text-xs font-semibold leading-tight sm:text-sm">
                {tile.title}
              </span>
              <span className="hidden text-xs text-muted-foreground sm:block">{tile.text}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
