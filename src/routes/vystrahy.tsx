import { createFileRoute } from "@tanstack/react-router";
import {
  listActiveWarnings,
  listArchivedWarnings,
  type Warning,
} from "@/lib/warnings.functions";
import { AlertTriangle, CloudRain, CloudSnow, Wind, Zap, Sun, Snowflake, Waves, CloudFog, ThermometerSun } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const Route = createFileRoute("/vystrahy")({
  head: () => ({
    meta: [
      { title: "Výstrahy počasia — Severe Weather Slovakia" },
      {
        name: "description",
        content:
          "Aktuálne výstrahy pred nebezpečným počasím na Slovensku — búrky, vietor, dážď, sneh a ďalšie extrémne javy.",
      },
      { property: "og:title", content: "Výstrahy počasia — Severe Weather Slovakia" },
      {
        property: "og:description",
        content: "Aktuálne výstrahy pred nebezpečným počasím na Slovensku.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/vystrahy" }],
  }),
  loader: async () => ({
    active: await listActiveWarnings(),
    archive: await listArchivedWarnings(),
  }),
  component: VystrahyPage,
});

const PHENOMENON_ICON: Record<string, LucideIcon> = {
  thunderstorm: Zap,
  wind: Wind,
  rain: CloudRain,
  snow: CloudSnow,
  ice: Snowflake,
  fog: CloudFog,
  heat: Sun,
  cold: ThermometerSun,
  flood: Waves,
  other: AlertTriangle,
};

const PHENOMENON_LABEL: Record<string, string> = {
  thunderstorm: "Búrky",
  wind: "Vietor",
  rain: "Dážď",
  snow: "Sneženie",
  ice: "Poľadovica",
  fog: "Hmla",
  heat: "Horúčavy",
  cold: "Mráz",
  flood: "Povodne",
  other: "Iné",
};

const LEVEL_LABEL: Record<string, string> = {
  yellow: "1. stupeň — žltá",
  orange: "2. stupeň — oranžová",
  red: "3. stupeň — červená",
};

const LEVEL_STYLE: Record<string, string> = {
  yellow: "border-yellow-500/40 bg-yellow-500/10 text-yellow-200",
  orange: "border-orange-500/50 bg-orange-500/10 text-orange-200",
  red: "border-red-500/60 bg-red-500/15 text-red-200",
};

const LEVEL_ACCENT: Record<string, string> = {
  yellow: "bg-yellow-500",
  orange: "bg-orange-500",
  red: "bg-red-500",
};

function formatDT(iso: string) {
  return new Date(iso).toLocaleString("sk-SK", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function WarningCard({ w, archived = false }: { w: Warning; archived?: boolean }) {
  const Icon = PHENOMENON_ICON[w.phenomenon] ?? AlertTriangle;
  return (
    <article
      className={`relative overflow-hidden rounded-xl border ${LEVEL_STYLE[w.level] ?? LEVEL_STYLE.yellow} ${
        archived ? "opacity-70" : ""
      }`}
    >
      <div className={`absolute inset-y-0 left-0 w-1 ${LEVEL_ACCENT[w.level] ?? LEVEL_ACCENT.yellow}`} />
      <div className="p-5 pl-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-background/40 px-2 py-1">
            <Icon className="h-3.5 w-3.5" />
            {PHENOMENON_LABEL[w.phenomenon] ?? "Iné"}
          </span>
          <span className="rounded-md bg-background/40 px-2 py-1 uppercase tracking-wider">
            {LEVEL_LABEL[w.level] ?? w.level}
          </span>
          {archived && (
            <span className="rounded-md bg-background/40 px-2 py-1 text-muted-foreground">
              Uplynulá
            </span>
          )}
        </div>
        <h3 className="text-lg font-semibold text-foreground">{w.title}</h3>
        <p className="mt-2 whitespace-pre-line text-sm text-foreground/80">{w.description}</p>
        {w.regions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {w.regions.map((r) => (
              <span key={r} className="rounded-full bg-background/40 px-2 py-0.5 text-xs">
                {r}
              </span>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-muted-foreground">
          Platnosť: <span className="text-foreground/80">{formatDT(w.valid_from)}</span>
          {" – "}
          <span className="text-foreground/80">{formatDT(w.valid_to)}</span>
        </p>
      </div>
    </article>
  );
}

function VystrahyPage() {
  const { active, archive } = Route.useLoaderData() as {
    active: Warning[];
    archive: Warning[];
  };

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-10">
          <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-primary shadow-glow">
            <AlertTriangle className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Výstrahy počasia
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
            Aktuálne výstrahy pred nebezpečným počasím na Slovensku. Stupne označujú
            závažnosť javu — od žltej po červenú.
          </p>
        </header>

        <section className="mb-14">
          <h2 className="mb-4 text-xl font-semibold text-foreground">
            Aktívne výstrahy
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              ({active.length})
            </span>
          </h2>
          {active.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-8 text-center">
              <p className="text-muted-foreground">
                Momentálne nie sú vydané žiadne aktívne výstrahy. 🌤️
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {active.map((w) => (
                <WarningCard key={w.id} w={w} />
              ))}
            </div>
          )}
        </section>

        {archive.length > 0 && (
          <section>
            <h2 className="mb-4 text-xl font-semibold text-foreground">Archív</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {archive.map((w) => (
                <WarningCard key={w.id} w={w} archived />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}