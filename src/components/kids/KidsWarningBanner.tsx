import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDistrictWarnings } from "@/lib/district-warnings.functions";
import { activeJavs, type WarningJav } from "@/lib/district-warnings";

/** Jav upozornenia → téma pre deti. */
const JAV_TOPIC: Record<WarningJav, { slug: string; text: string; emoji: string }> = {
  burky: { slug: "burka", text: "búrky", emoji: "⛈️" },
  dazd: { slug: "dazd", text: "silný dážď", emoji: "🌧️" },
  sneh: { slug: "sneh-mraz", text: "sneženie", emoji: "🌨️" },
  vietor: { slug: "vietor", text: "silný vietor", emoji: "🌬️" },
  mrznuci_dazd: { slug: "sneh-mraz", text: "mrznúci dážď", emoji: "🧊" },
  poladovica: { slug: "sneh-mraz", text: "poľadovica", emoji: "⛸️" },
};

/** Ak práve platí upozornenie SWS, deťom ukáže, čo robiť (len zverejnené upozornenia). */
export default function KidsWarningBanner({ onlyTopic }: { onlyTopic?: string } = {}) {
  const fetchWarnings = useServerFn(getDistrictWarnings);
  const { data } = useQuery({
    queryKey: ["district-warnings"],
    queryFn: () => fetchWarnings(),
    refetchInterval: 5 * 60_000,
  });
  const javs = (data ? activeJavs(data) : []).filter(
    (j) => !onlyTopic || JAV_TOPIC[j].slug === onlyTopic,
  );
  if (javs.length === 0) return null;
  const topics = [...new Map(javs.map((j) => [JAV_TOPIC[j].slug, JAV_TOPIC[j]])).values()];

  return (
    <div role="alert" className="rounded-3xl border-2 border-warning bg-warning/15 p-5">
      <p className="kids-font text-xl font-bold text-foreground">
        ⚠️ Pozor! Meteorológovia upozorňujú na: {javs.map((j) => JAV_TOPIC[j].text).join(", ")}
      </p>
      <p className="mt-1 text-base text-foreground">
        Povedz to doma dospelým a pozri si, ako sa správať bezpečne:
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {topics.map((t) =>
          onlyTopic ? null : (
            <Link
              key={t.slug}
              to="/deti/$tema"
              params={{ tema: t.slug }}
              className="rounded-full bg-card px-4 py-2 text-sm font-bold text-foreground shadow-sm transition hover:bg-accent"
            >
              {t.emoji} Čo robiť
            </Link>
          ),
        )}
        {onlyTopic ? (
          <a
            href="#pravidla"
            className="rounded-full bg-card px-4 py-2 text-sm font-bold text-foreground shadow-sm transition hover:bg-accent"
          >
            👇 Pravidlá bezpečnosti
          </a>
        ) : null}
      </div>
    </div>
  );
}
